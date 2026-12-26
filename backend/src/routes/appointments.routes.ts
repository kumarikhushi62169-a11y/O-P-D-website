import { randomBytes } from "node:crypto";
import { Router } from "express";
import { Types } from "mongoose";
import { HttpError } from "../errors/HttpError";
import { Appointment } from "../models/Appointment";
import { Clinic } from "../models/Clinic";
import { Doctor } from "../models/Doctor";
import { Patient } from "../models/Patient";
import { Token } from "../models/Token";
import { TokenSequence } from "../models/TokenSequence";
import { buildIdentityKey } from "../utils/patientIdentity";
import { publishTokenUpdate } from "../realtime/queue";
import { refreshQueuePositions } from "../services/queue.service";
import { indiaDateOffset } from "../utils/indiaDate";
import { bookingSchema, parseSchema } from "../validation/forms";

export const appointmentRoutes = Router();

const referencePattern = /^BK-[A-F0-9]{20}$/i;

function createBookingReference(): string {
  return `BK-${randomBytes(10).toString("hex").toUpperCase()}`;
}

function tokenLabel(tokenNumber: number): string {
  return `A-${String(tokenNumber).padStart(3, "0")}`;
}

appointmentRoutes.post("/", async (request, response) => {
  const data = parseSchema(bookingSchema, request.body);
  const today = indiaDateOffset(0);
  const tomorrow = indiaDateOffset(1);
  if (data.appointmentDate < today || data.appointmentDate > tomorrow) {
    throw new HttpError(400, "Appointments can currently be booked for today or tomorrow only.");
  }

  const doctor = await Doctor.findOne({
    _id: new Types.ObjectId(data.doctorId),
    listingStatus: "published",
  }).lean();
  if (!doctor) throw new HttpError(404, "Doctor was not found.");
  if (!doctor.clinicId) throw new HttpError(409, "This doctor's clinic is not available for online booking.");
  if (doctor.isManuallyClosed === true) throw new HttpError(409, "This doctor's OPD is currently closed.");
  if (doctor.isPaused === true) throw new HttpError(409, "This doctor's OPD is currently paused.");

  const clinic = await Clinic.findById(doctor.clinicId).select("registrationStatus").lean();
  if (!clinic || clinic.registrationStatus !== "approved") {
    throw new HttpError(409, "This clinic is not approved for online bookings.");
  }

  // Day-level availability must use the selected appointment date, not today's date.
  if (Array.isArray(doctor.workingDays) && doctor.workingDays.length > 0) {
    const appointmentWeekday = new Date(`${data.appointmentDate}T00:00:00.000Z`).getUTCDay();
    if (!doctor.workingDays.includes(appointmentWeekday)) throw new HttpError(409, "This doctor is not available on this day.");
  }

  const patientMobile = data.patientMobile;
  const patientCountry = data.patientCountry;
  const patientCountryCode = data.patientCountryCode;
  const patientName = data.patientName.trim();
  const identityKey = buildIdentityKey(patientName, patientMobile, patientCountryCode);

  // Resolve (or create) the stable patient. Identity is name+mobile composite:
  // never mobile alone and never name alone, so different people sharing a
  // phone stay separate while repeat bookings by the same person link together.
  let patient = await Patient.findOne({ identityKey });
  if (!patient) {
    try {
      patient = await Patient.create({
        name: patientName,
        mobile: patientMobile,
        country: patientCountry,
        countryCode: patientCountryCode,
        identityKey,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) patient = await Patient.findOne({ identityKey });
      else throw error;
    }
  }
  if (!patient) throw new HttpError(500, "Could not resolve patient.");
  if (patient.mobile !== patientMobile || patient.country !== patientCountry || patient.countryCode !== patientCountryCode) {
    patient.mobile = patientMobile;
    patient.country = patientCountry;
    patient.countryCode = patientCountryCode;
    await patient.save();
  }

  const activeBookingKey = `${doctor._id}:${data.appointmentDate}:${patientMobile}`;
  const bookingReference = createBookingReference();
  const appointment = await Appointment.create({
    doctorId: doctor._id,
    clinicId: doctor.clinicId,
    patientId: patient._id,
    patientName,
    patientMobile,
    patientCountry,
    patientCountryCode,
    identityStatus: patient.needsReview ? "needs_review" : "linked",
    patientAge: data.patientAge,
    patientAgeUnit: data.patientAgeUnit,
    patientAddress: data.patientAddress || undefined,
    appointmentDate: data.appointmentDate,
    bookingReference,
    activeBookingKey,
    privacyConsentAt: new Date(),
    status: "booked",
  });

  const sequence = await TokenSequence.findOneAndUpdate(
    { doctorId: doctor._id, appointmentDate: data.appointmentDate },
    { $inc: { nextValue: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  const tokenNumber = sequence.nextValue;
  const earlierTokens = await Token.countDocuments({
    doctorId: doctor._id,
    appointmentDate: data.appointmentDate,
    status: { $in: ["waiting", "serving"] },
  });
  const queuePosition = earlierTokens + 1;

  let token;
  try {
    token = await Token.create({
      appointmentId: appointment._id,
      doctorId: doctor._id,
      clinicId: doctor.clinicId,
      appointmentDate: data.appointmentDate,
      bookingReference,
      tokenNumber,
      queuePosition,
      estimatedWaitMinutes: Math.max(0, queuePosition - 1) * 15,
      status: "waiting",
    });
  } catch (error) {
    // Keep the appointment as an auditable record when token creation fails.
    // Releasing its active key allows a later booking attempt without deleting history.
    await Appointment.updateOne(
      { _id: appointment._id },
      { $set: { status: "failed" }, $unset: { activeBookingKey: 1 } },
    );
    throw error;
  }
  if (!token) throw new HttpError(500, "Could not create the queue token.");

  // Recompute active positions and publish both doctor queue and personal
  // token updates so connected profile and tracking pages update immediately.
  await refreshQueuePositions(request, doctor._id, data.appointmentDate);
  const refreshedToken = await Token.findById(token._id);
  const responseToken = refreshedToken ?? token;

  response.status(201).json({
    success: true,
    data: {
      bookingReference,
      tokenNumber,
      tokenLabel: tokenLabel(tokenNumber),
      appointmentDate: data.appointmentDate,
      queuePosition: responseToken.queuePosition,
      estimatedWaitMinutes: responseToken.estimatedWaitMinutes,
      status: responseToken.status,
    },
  });
});

appointmentRoutes.post("/:reference/cancel", async (request, response) => {
  const reference = String(request.params.reference).toUpperCase();
  if (!referencePattern.test(reference)) throw new HttpError(400, "Enter a valid booking reference.");
  const appointment = await Appointment.findOne({ bookingReference: reference });
  if (!appointment) throw new HttpError(404, "Booking reference was not found.");
  if (appointment.status !== "booked") throw new HttpError(409, "This appointment can no longer be cancelled.");

  const cancelledAppointment = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: "booked" },
    { $set: { status: "cancelled" }, $unset: { activeBookingKey: 1 } },
    { new: true },
  );
  if (!cancelledAppointment) throw new HttpError(409, "This appointment can no longer be cancelled.");

  const token = await Token.findOneAndUpdate(
    { appointmentId: appointment._id, status: { $in: ["waiting", "serving"] } },
    { $set: { status: "cancelled", queuePosition: 0, estimatedWaitMinutes: 0 } },
    { new: true },
  );
  if (!token) throw new HttpError(500, "The appointment was cancelled, but its queue token could not be updated.");

  publishTokenUpdate(request, token);
  await refreshQueuePositions(request, token.doctorId, token.appointmentDate);
  response.json({
    success: true,
    data: {
      bookingReference: token.bookingReference,
      tokenLabel: tokenLabel(token.tokenNumber),
      status: token.status,
    },
  });
});
