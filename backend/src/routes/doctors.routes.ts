import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { HttpError } from "../errors/HttpError";
import { Clinic } from "../models/Clinic";
import { Doctor } from "../models/Doctor";
import { Token } from "../models/Token";
import { indiaDateOffset } from "../utils/indiaDate";
import { getOpdScheduleStatus } from "../utils/opdSchedule";

export const doctorRoutes = Router();

type DoctorSearchFilter = {
  listingStatus: "published";
  specialty?: string;
  consultationFee?: { $gte?: number; $lte?: number };
  clinicId?: { $in: Types.ObjectId[] };
  $or?: Array<{ name?: RegExp; specialty?: RegExp; clinicId?: { $in: Types.ObjectId[] } }>;
};

const filtersSchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(100).optional(),
  specialty: z.string().trim().max(100).optional(),
  availability: z.enum(["available"]).optional(),
  minFee: z.coerce.number().min(0).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(100),
}).refine((value) => value.minFee === undefined || value.maxFee === undefined || value.minFee <= value.maxFee, {
  message: "Minimum consultation fee cannot exceed the maximum fee.",
});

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

  const [clinic, servingToken, waitingCount] = await Promise.all([
    Clinic.findById(doctor.clinicId).select("clinicName address city state pincode").lean(),
    Token.findOne({
      doctorId: doctor._id,
      clinicId: doctor.clinicId,
      appointmentDate: indiaDateOffset(0),
      status: "serving",
    }).sort({ tokenNumber: 1 }).lean(),
    Token.countDocuments({
      doctorId: doctor._id,
      clinicId: doctor.clinicId,
      appointmentDate: indiaDateOffset(0),
      status: "waiting",
    }),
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
      open: getOpdScheduleStatus(doctor) === "open",
      verified: doctor.verified,
      isOpen: doctor.isOpen,
      isPaused: doctor.isPaused,
      queue: {
        appointmentDate: indiaDateOffset(0),
        status: servingToken ? "serving" : waitingCount > 0 ? "waiting" : "no-patients",
        servingToken: servingToken ? `A-${String(servingToken.tokenNumber).padStart(3, "0")}` : null,
        servingTokenNumber: servingToken?.tokenNumber ?? null,
        waitingCount,
      },
    },
  });
});

doctorRoutes.get("/", async (request, response) => {
  const parsed = filtersSchema.safeParse(request.query);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid doctor search filters.");

  const { q, city, specialty, availability, minFee, maxFee, page, limit } = parsed.data;
  const filter: DoctorSearchFilter = { listingStatus: "published" };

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
    const availableDoctors = (await Doctor.find(filter).sort({ name: 1 }).lean())
      .filter((doctor) => getOpdScheduleStatus(doctor) === "open");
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
        open: getOpdScheduleStatus(doctor) === "open",
        verified: doctor.verified,
      };
    }),
    pagination: { page, limit, total },
  });
});
