import { randomBytes } from "node:crypto";
import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { HttpError } from "../errors/HttpError";
import { Appointment } from "../models/Appointment";
import { Doctor } from "../models/Doctor";
import { Patient } from "../models/Patient";
import { Token } from "../models/Token";
import { TokenSequence } from "../models/TokenSequence";
import { buildIdentityKey } from "../utils/patientIdentity";
import { publishTokenUpdate } from "../realtime/queue";
import { refreshQueuePositions } from "../services/queue.service";
import { indiaDateOffset } from "../utils/indiaDate";

export const appointmentRoutes = Router();

const bookingSchema = z.object({
  doctorId: z.string().regex(/^[a-f\d]{24}$/i, "Select a valid doctor."),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid appointment date."),
  patientName: z.string().trim().min(2, "Enter the patient's full name.").max(120),
  patientMobile: z.string().trim().regex(/^\+?[0-9\s()-]{10,18}$/, "Enter a valid mobile number."),
  patientAge: z.preprocess(
    (value) => value === "" || value === null ? undefined : value,
    z.coerce.number().int().min(0).max(130).optional(),
  ),
  patientAgeUnit: z.enum(["Days", "Months", "Years"]).optional(),
  patientAddress: z.string().trim().max(300).optional(),
  privacyConsent: z.literal(true, "Please accept the Terms of Use and Privacy Policy."),
});

function normalizeMobile(value: string): string {
  return value.replace(/\D/g, "");
}

function createBookingReference(): string {
  return `BK-${randomBytes(10).toString("hex").toUpperCase()}`;
}

function tokenLabel(tokenNumber: number): string {
  return `A-${String(tokenNumber).padStart(3, "0")}`;
}

appointmentRoutes.post("/", async (request, response) => {
  const parsed = bookingSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid booking details.");

  const data = parsed.data;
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

  const patientMobile = normalizeMobile(data.patientMobile);
  const patientName = data.patientName.trim();
  const identityKey = buildIdentityKey(patientName, patientMobile);

  // Resolve (or create) the stable patient. Identity is name+mobile composite:
  // never mobile alone and never name alone, so different people sharing a
  // phone stay separate while repeat bookings by the same person link together.
  let patient = await Patient.findOne({ identityKey });
  if (!patient) {
    try {
      patient = await Patient.create({ name: patientName, mobile: patientMobile, identityKey });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) patient = await Patient.findOne({ identityKey });
      else throw error;
    }
  }
  if (!patient) throw new HttpError(500, "Could not resolve patient.");

  const activeBookingKey = `${doctor._id}:${data.appointmentDate}:${patientMobile}`;
  const bookingReference = createBookingReference();
  const appointment = await Appointment.create({
    doctorId: doctor._id,
    clinicId: doctor.clinicId,
    patientId: patient._id,
    patientName,
    patientMobile,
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
    await Appointment.deleteOne({ _id: appointment._id });
    throw error;
  }

  response.status(201).json({
    success: true,
    data: {
      bookingReference,
      tokenNumber,
      tokenLabel: tokenLabel(tokenNumber),
      appointmentDate: data.appointmentDate,
      queuePosition,
      estimatedWaitMinutes: token.estimatedWaitMinutes,
      status: token.status,
    },
  });
});

appointmentRoutes.post("/:reference/cancel", async (request, response) => {
  const reference = String(request.params.reference).toUpperCase();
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
