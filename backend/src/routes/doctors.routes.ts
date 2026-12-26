import { Router } from "express";
import { QueryFilter, Types } from "mongoose";
import { HttpError } from "../errors/HttpError";
import { Clinic } from "../models/Clinic";
import { Doctor, DoctorRecord } from "../models/Doctor";
import { Token } from "../models/Token";
import { indiaDateOffset } from "../utils/indiaDate";
import { getOpdScheduleStatus } from "../utils/opdSchedule";
import { doctorFiltersSchema, parseSchema } from "../validation/forms";

export const doctorRoutes = Router();

function escapedRegex(value: string): RegExp {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

doctorRoutes.get("/specialties", async (_request, response) => {
  const specialties = await Doctor.distinct("specialty", {
    listingStatus: "published",
    specialty: { $type: "string" },
  });
  response.json({ success: true, data: specialties.filter((value): value is string => typeof value === "string").sort() });
});

doctorRoutes.get("/:doctorId", async (request, response) => {
  const doctorId = request.params.doctorId;
  if (!Types.ObjectId.isValid(doctorId)) throw new HttpError(400, "Select a valid doctor.");

  const doctor = await Doctor.findOne({ _id: doctorId, listingStatus: "published" }).lean();
  if (!doctor) throw new HttpError(404, "Doctor was not found.");
  const opdStatus = getOpdScheduleStatus(doctor);

  const queueDate = indiaDateOffset(0);
  const [clinic, servingToken, waitingTokens] = await Promise.all([
    Clinic.findById(doctor.clinicId).select("clinicName address city state pincode").lean(),
    Token.findOne({
      doctorId: doctor._id,
      clinicId: doctor.clinicId,
      appointmentDate: queueDate,
      status: "serving",
    }).sort({ tokenNumber: 1 }).select("tokenNumber").lean(),
    Token.find({
      doctorId: doctor._id,
      clinicId: doctor.clinicId,
      appointmentDate: queueDate,
      status: "waiting",
    }).sort({ tokenNumber: 1 }).select("tokenNumber").lean(),
  ]);

  response.json({
    success: true,
    data: {
      id: String(doctor._id),
      name: doctor.name,
      specialty: doctor.specialty ?? "",
      qualification: doctor.qualification ?? null,
      yearsExperience: doctor.yearsExperience ?? null,
      competencies: doctor.competencies ?? [],
      profileImageUrl: doctor.profileImageUrl ?? null,
      clinicId: doctor.clinicId ? String(doctor.clinicId) : null,
      clinic: clinic?.clinicName ?? "",
      clinicAddress: [clinic?.address, clinic?.city, clinic?.state, clinic?.pincode].filter(Boolean).join(", "),
      city: clinic?.city ?? "",
      timings: doctor.timings ?? "",
      workingDays: doctor.workingDays ?? null,
      opdSessions: doctor.opdSessions ?? null,
      fee: doctor.consultationFee ?? null,
      open: opdStatus === "open",
      opdStatus,
      verified: doctor.verified,
      isOpen: doctor.isOpen,
      isPaused: doctor.isPaused,
      queue: {
        appointmentDate: queueDate,
        status: servingToken ? "serving" : waitingTokens.length > 0 ? "waiting" : "no-patients",
        servingToken: servingToken ? `A-${String(servingToken.tokenNumber).padStart(3, "0")}` : null,
        servingTokenNumber: servingToken?.tokenNumber ?? null,
        waitingCount: waitingTokens.length,
        waitingTokenNumbers: waitingTokens.map((token) => token.tokenNumber),
      },
    },
  });
});

doctorRoutes.get("/", async (request, response) => {
  const data = parseSchema(doctorFiltersSchema, request.query);

  const { q, city, specialty, availability, minFee, maxFee, page, limit } = data;
  const filter: QueryFilter<DoctorRecord> = { listingStatus: "published" };

  if (specialty) filter.specialty = specialty;
  if (minFee !== undefined || maxFee !== undefined) {
    const feeFilter: { $gte?: number; $lte?: number } = {};
    if (minFee !== undefined) feeFilter.$gte = minFee;
    if (maxFee !== undefined) feeFilter.$lte = maxFee;
    filter.consultationFee = feeFilter;
  }

  const matchingClinics = q
    ? await Clinic.find({
      ...(city ? { city: escapedRegex(city) } : {}),
      clinicName: escapedRegex(q),
    }).select("_id").lean()
    : [];
  const clinicIds = matchingClinics.map((clinic) => clinic._id);
  const cityClinics = city
    ? await Clinic.find({ city: escapedRegex(city) }).select("_id").lean()
    : [];
  const cityClinicIds = cityClinics.map((clinic) => clinic._id);

  if (city && cityClinicIds.length === 0) {
    response.json({ success: true, data: [], pagination: { page, limit, total: 0 } });
    return;
  }

  if (q) {
    filter.$or = [
      { name: escapedRegex(q) },
      { specialty: escapedRegex(q) },
      ...(clinicIds.length ? [{ clinicId: { $in: clinicIds } }] : []),
    ];
  }
  if (city) filter.clinicId = { $in: cityClinicIds };

  let doctors;
  let total: number;
  if (availability === "available") {
    const now = new Date();
    const nowParts = new Intl.DateTimeFormat("en", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      .indexOf(nowParts.find((part) => part.type === "weekday")?.value ?? "");
    const currentTime = `${nowParts.find((part) => part.type === "hour")?.value ?? "00"}:${nowParts.find((part) => part.type === "minute")?.value ?? "00"}`;
    const legacyTimingsPattern = /^\s*([01]\d|2[0-3]):[0-5]\d\s*-\s*([01]\d|2[0-3]):[0-5]\d\s*$/;
    const availabilityCandidates: QueryFilter<DoctorRecord> = {
      $or: [
        {
          workingDays: weekday,
          opdSessions: { $elemMatch: { startTime: { $lte: currentTime }, endTime: { $gt: currentTime } } },
        },
        {
          $and: [
            {
              $or: [
                { workingDays: { $exists: false } },
                { workingDays: { $size: 0 } },
                { opdSessions: { $exists: false } },
                { opdSessions: { $size: 0 } },
              ],
            },
            { timings: legacyTimingsPattern },
          ],
        },
      ],
    };
    const candidateDoctors = await Doctor.find({ $and: [filter, availabilityCandidates] }).sort({ name: 1 }).lean();
    const availableDoctors = candidateDoctors
      .filter((doctor) => getOpdScheduleStatus(doctor, now) === "open");
    total = availableDoctors.length;
    doctors = availableDoctors.slice((page - 1) * limit, page * limit);
  } else {
    [doctors, total] = await Promise.all([
      Doctor.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Doctor.countDocuments(filter),
    ]);
  }
  const doctorClinicIds = doctors.flatMap((doctor) => doctor.clinicId ? [doctor.clinicId] : []);
  const clinics = await Clinic.find({ _id: { $in: doctorClinicIds } }).select("clinicName city").lean();
  const clinicById = new Map(clinics.map((clinic) => [String(clinic._id), clinic]));

  response.json({
    success: true,
    data: doctors.map((doctor) => {
      const clinic = doctor.clinicId ? clinicById.get(String(doctor.clinicId)) : undefined;
      const opdStatus = getOpdScheduleStatus(doctor);
      return {
        id: String(doctor._id),
        name: doctor.name,
        specialty: doctor.specialty,
        qualification: doctor.qualification ?? null,
        yearsExperience: doctor.yearsExperience ?? null,
        competencies: doctor.competencies ?? [],
        profileImageUrl: doctor.profileImageUrl ?? null,
        clinicId: doctor.clinicId ? String(doctor.clinicId) : null,
        clinic: clinic?.clinicName ?? "",
        city: clinic?.city ?? "",
        timings: doctor.timings ?? "",
        workingDays: doctor.workingDays ?? null,
        opdSessions: doctor.opdSessions ?? null,
        fee: doctor.consultationFee ?? null,
        open: opdStatus === "open",
        opdStatus,
        verified: doctor.verified,
      };
    }),
    pagination: { page, limit, total },
  });
});
