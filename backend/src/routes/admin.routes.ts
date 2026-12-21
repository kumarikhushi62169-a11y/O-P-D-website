import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { HttpError } from "../errors/HttpError";
import { requireAuth, requireRole } from "../middleware/auth";
import { Appointment } from "../models/Appointment";
import { Clinic } from "../models/Clinic";
import { ContactInquiry } from "../models/ContactInquiry";
import { Doctor } from "../models/Doctor";
import { Token } from "../models/Token";
import { User } from "../models/User";
import { publishTokenUpdate } from "../realtime/queue";
import { refreshQueuePositions } from "../services/queue.service";
import { indiaDateOffset } from "../utils/indiaDate";

export const adminRoutes = Router();
adminRoutes.use(requireAuth, requireRole("admin"));

const referencePattern = /^BK-[A-F0-9]{20}$/i;

// Patient identity: prefer the stable patientId when linked, else a composite
// name+mobile legacy key. Never mobile alone and never name alone.
const patientKeyExpr = {
  $cond: [
    { $ne: [{ $ifNull: ["$patientId", null] }, null] },
    { $concat: ["p:", { $toString: "$patientId" }] },
    { $concat: ["legacy:", { $toLower: "$patientName" }, "|", "$patientMobile"] },
  ],
};

const distinctPatientCount = () =>
  Appointment.aggregate([
    { $addFields: { patientKey: patientKeyExpr } },
    { $group: { _id: "$patientKey" } },
  ]).then((rows) => rows.length);

const doctorInput = z.object({
  name: z.string().trim().min(2).max(120),
  specialty: z.string().trim().max(100).optional().default(""),
  qualification: z.string().trim().max(200).optional().default(""),
  yearsExperience: z.preprocess((value) => value === "" ? undefined : value, z.coerce.number().int().min(0).max(80).optional()),
  competencies: z.preprocess(
    (value) => typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : value,
    z.array(z.string().trim().min(1).max(100)).max(25).optional(),
  ),
  clinicId: z.string().regex(/^[a-f\d]{24}$/i).optional().or(z.literal("")),
  profileImageUrl: z.union([z.literal(""), z.string().url().startsWith("https://").max(500)]).optional(),
  timings: z.string().trim().max(100).optional().default(""),
  workingDays: z.preprocess((value) => {
    if (typeof value !== "string") return value;
    const dayNumbers: Record<string, number> = {
      sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tuesday: 2, wed: 3, wednesday: 3,
      thu: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
    };
    return value.split(",").map((day) => day.trim().toLowerCase()).filter(Boolean)
      .map((day) => /^\d$/.test(day) ? Number(day) : dayNumbers[day] ?? -1);
  }, z.array(z.number().int().min(0).max(6)).max(7).refine((days) => new Set(days).size === days.length, "Working days must not repeat.").optional()),
  opdSessions: z.preprocess((value) => {
    if (typeof value !== "string") return value;
    if (!value.trim()) return [];
    return value.split(",").map((session) => {
      const match = /^\s*((?:[01]\d|2[0-3]):[0-5]\d)\s*-\s*((?:[01]\d|2[0-3]):[0-5]\d)\s*$/.exec(session);
      return match ? { startTime: match[1], endTime: match[2] } : { startTime: session.trim(), endTime: "" };
    });
  }, z.array(z.object({
    startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  }).refine((session) => session.startTime < session.endTime, "OPD session end time must be after its start time.")).max(4)
    .superRefine((sessions, context) => {
      const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
      for (let index = 0; index < sessions.length; index += 1) {
        for (let nextIndex = index + 1; nextIndex < sessions.length; nextIndex += 1) {
          if (minutes(sessions[index].startTime) < minutes(sessions[nextIndex].endTime)
            && minutes(sessions[nextIndex].startTime) < minutes(sessions[index].endTime)) {
            context.addIssue({ code: "custom", message: "OPD sessions must not overlap." });
          }
        }
      }
    }).optional()),
  consultationFee: z.coerce.number().min(0).optional(),
  isOpen: z.boolean().default(false),
  verified: z.boolean().default(false),
  listingStatus: z.enum(["published", "pending", "hidden"]).default("pending"),
});
const clinicInput = z.object({
  clinicName: z.string().trim().min(2).max(160),
  address: z.string().trim().max(300).optional().default(""),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).optional().default(""),
  pincode: z.string().trim().max(10).optional().default(""),
  contactPhone: z.string().trim().max(15).optional().default(""),
  registrationStatus: z.enum(["approved", "pending", "rejected"]).default("approved"),
});
const idParam = (id: string): string => {
  if (!Types.ObjectId.isValid(id)) throw new HttpError(400, "Invalid record ID.");
  return id;
};

adminRoutes.get("/stats", async (_request, response) => {
  const [doctors, clinics, appointments, patients, tokens, pendingAppointments, newInquiries, recent] = await Promise.all([
    Doctor.countDocuments(),
    Clinic.countDocuments(),
    Appointment.countDocuments(),
    distinctPatientCount(),
    Token.countDocuments(),
    Appointment.countDocuments({ status: "booked" }),
    ContactInquiry.countDocuments({ status: "new" }),
    Appointment.find().sort({ createdAt: -1 }).limit(20).select("patientName patientMobile patientId doctorId appointmentDate status createdAt bookingReference").populate("doctorId", "name").lean(),
  ]);
  response.json({ success: true, data: { counts: { doctors, clinics, appointments, patients, tokens, pendingAppointments, newInquiries }, recent } });
});

adminRoutes.get("/doctors", async (_request, response) => {
  const doctors = await Doctor.find().sort({ name: 1 }).populate("clinicId", "clinicName city").lean();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const doctorsWithServing = await Promise.all(doctors.map(async (doctor) => {
    const serving = await Token.findOne({
      doctorId: doctor._id,
      appointmentDate: today,
      status: "serving",
    }).select("tokenNumber bookingReference queuePosition").lean();
    return { ...doctor, servingToken: serving ? { tokenNumber: serving.tokenNumber, bookingReference: serving.bookingReference, queuePosition: serving.queuePosition } : null };
  }));
  response.json({ success: true, data: doctorsWithServing });
});
adminRoutes.post("/doctors", async (request, response) => {
  const parsed = doctorInput.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid doctor details.");
  if (parsed.data.clinicId && !(await Clinic.exists({ _id: parsed.data.clinicId }))) throw new HttpError(400, "Selected clinic does not exist.");
  const doctor = await Doctor.create({ ...parsed.data, clinicId: parsed.data.clinicId || undefined, profileImageUrl: parsed.data.profileImageUrl || undefined });
  response.status(201).json({ success: true, data: doctor });
});
adminRoutes.patch("/doctors/:id", async (request, response) => {
  const parsed = doctorInput.partial().safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid doctor details.");
  if (parsed.data.clinicId && !(await Clinic.exists({ _id: parsed.data.clinicId }))) throw new HttpError(400, "Selected clinic does not exist.");
  const values = { ...parsed.data } as Record<string, unknown>;
  const unsetValues: Record<string, 1> = {};
  if ("yearsExperience" in values && values.yearsExperience === undefined) {
    delete values.yearsExperience;
    unsetValues.yearsExperience = 1;
  }
  if (values.clinicId === "") {
    delete values.clinicId;
    unsetValues.clinicId = 1;
  }
  if (values.profileImageUrl === "") {
    delete values.profileImageUrl;
    unsetValues.profileImageUrl = 1;
  }
  const update = Object.keys(unsetValues).length ? { $set: values, $unset: unsetValues } : { $set: values };
  const doctor = await Doctor.findByIdAndUpdate(idParam(String(request.params.id)), update, { new: true, runValidators: true });
  if (!doctor) throw new HttpError(404, "Doctor not found.");
  response.json({ success: true, data: doctor });
});
adminRoutes.delete("/doctors/:id", async (request, response) => {
  const id = idParam(String(request.params.id));
  if (await Appointment.exists({ doctorId: id }) || await Token.exists({ doctorId: id })) throw new HttpError(409, "This doctor has appointment or token history. Hide the listing to preserve records.");
  const deleted = await Doctor.findByIdAndDelete(id);
  if (!deleted) throw new HttpError(404, "Doctor not found.");
  response.json({ success: true, data: { deleted: true } });
});

const opdStatusSchema = z.object({
  isOpen: z.boolean().optional(),
  isPaused: z.boolean().optional(),
}).refine((value) => value.isOpen !== undefined || value.isPaused !== undefined, {
  message: "Provide isOpen or isPaused.",
});

adminRoutes.patch("/doctors/:id/opd-status", async (request, response) => {
  const id = idParam(String(request.params.id));
  const parsed = opdStatusSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, "Invalid OPD status details.");

  const doctor = await Doctor.findById(id);
  if (!doctor) throw new HttpError(404, "Doctor not found.");

  if (parsed.data.isOpen !== undefined) doctor.isOpen = parsed.data.isOpen;
  if (parsed.data.isPaused !== undefined) doctor.isPaused = parsed.data.isPaused;
  await doctor.save();

  response.json({ success: true, data: { id: String(doctor._id), isOpen: doctor.isOpen, isPaused: doctor.isPaused } });
});

adminRoutes.post("/doctors/:id/call-next", async (request, response) => {
  const id = idParam(String(request.params.id));
  const doctor = await Doctor.findOne({ _id: id, listingStatus: "published" });
  if (!doctor) throw new HttpError(404, "Doctor not found.");
  if (doctor.isOpen === false) throw new HttpError(409, "OPD is currently closed.");
  if (doctor.isPaused === true) throw new HttpError(409, "OPD is currently paused.");

  const today = indiaDateOffset(0);
  const currentServing = await Token.findOne({
    doctorId: doctor._id,
    clinicId: doctor.clinicId,
    appointmentDate: today,
    status: "serving",
  });

  if (currentServing) {
    currentServing.status = "completed";
    currentServing.queuePosition = 0;
    currentServing.estimatedWaitMinutes = 0;
    await currentServing.save();
    await Appointment.updateOne(
      { _id: currentServing.appointmentId },
      { $set: { status: "completed" }, $unset: { activeBookingKey: 1 } },
    );
    publishTokenUpdate(request, {
      doctorId: currentServing.doctorId,
      clinicId: currentServing.clinicId,
      bookingReference: currentServing.bookingReference,
      appointmentDate: currentServing.appointmentDate,
      tokenNumber: currentServing.tokenNumber,
      queuePosition: 0,
      estimatedWaitMinutes: 0,
      status: "completed",
    });
  }

  const nextToken = await Token.findOne({
    doctorId: doctor._id,
    clinicId: doctor.clinicId,
    appointmentDate: today,
    status: "waiting",
  }).sort({ tokenNumber: 1 });

  if (!nextToken) {
    await refreshQueuePositions(request, doctor._id, today);
    return response.json({
      success: true,
      data: { tokenNumber: null, tokenLabel: null, status: currentServing ? "completed" : "no-waiting" },
    });
  }

  nextToken.status = "serving";
  nextToken.queuePosition = 1;
  nextToken.estimatedWaitMinutes = 0;
  await nextToken.save();

  publishTokenUpdate(request, {
    doctorId: nextToken.doctorId,
    clinicId: nextToken.clinicId,
    bookingReference: nextToken.bookingReference,
    appointmentDate: nextToken.appointmentDate,
    tokenNumber: nextToken.tokenNumber,
    queuePosition: nextToken.queuePosition,
    estimatedWaitMinutes: nextToken.estimatedWaitMinutes,
    status: "serving",
  });
  await refreshQueuePositions(request, nextToken.doctorId, nextToken.appointmentDate);

  response.json({
    success: true,
    data: {
      tokenNumber: nextToken.tokenNumber,
      tokenLabel: `A-${String(nextToken.tokenNumber).padStart(3, "0")}`,
      bookingReference: nextToken.bookingReference,
      status: "serving",
    },
  });
});

adminRoutes.patch("/tokens/:reference/no-show", async (request, response) => {
  const reference = String(request.params.reference).toUpperCase();
  if (!referencePattern.test(reference)) throw new HttpError(400, "Enter a valid booking reference.");

  const token = await Token.findOne({ bookingReference: reference });
  if (!token) throw new HttpError(404, "Token was not found.");
  if (token.status !== "waiting" && token.status !== "serving") {
    throw new HttpError(409, "This token is no longer active.");
  }

  token.status = "cancelled";
  token.queuePosition = 0;
  token.estimatedWaitMinutes = 0;
  await token.save();

  await Appointment.updateOne(
    { _id: token.appointmentId },
    { $set: { status: "cancelled" }, $unset: { activeBookingKey: 1 } },
  );

  publishTokenUpdate(request, {
    doctorId: token.doctorId,
    clinicId: token.clinicId,
    bookingReference: token.bookingReference,
    appointmentDate: token.appointmentDate,
    tokenNumber: token.tokenNumber,
    queuePosition: 0,
    estimatedWaitMinutes: 0,
    status: "cancelled",
  });
  await refreshQueuePositions(request, token.doctorId, token.appointmentDate);

  response.json({ success: true, data: { bookingReference: token.bookingReference, status: "cancelled" } });
});

adminRoutes.get("/clinics", async (_request, response) => {
  response.json({ success: true, data: await Clinic.find().sort({ clinicName: 1 }).lean() });
});
adminRoutes.post("/clinics", async (request, response) => {
  const parsed = clinicInput.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid clinic details.");
  const clinic = await Clinic.create({ ...parsed.data, normalizedName: parsed.data.clinicName.toLowerCase() });
  response.status(201).json({ success: true, data: clinic });
});
adminRoutes.patch("/clinics/:id", async (request, response) => {
  const parsed = clinicInput.partial().safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid clinic details.");
  const values = { ...parsed.data } as Record<string, unknown>;
  if (typeof values.clinicName === "string") values.normalizedName = values.clinicName.toLowerCase();
  const clinic = await Clinic.findByIdAndUpdate(idParam(String(request.params.id)), { $set: values }, { new: true, runValidators: true });
  if (!clinic) throw new HttpError(404, "Clinic not found.");
  response.json({ success: true, data: clinic });
});
adminRoutes.delete("/clinics/:id", async (request, response) => {
  const id = idParam(String(request.params.id));
  if (await Doctor.exists({ clinicId: id }) || await Appointment.exists({ clinicId: id })) throw new HttpError(409, "This clinic has linked doctors or appointments and cannot be deleted.");
  if (!(await Clinic.findByIdAndDelete(id))) throw new HttpError(404, "Clinic not found.");
  response.json({ success: true, data: { deleted: true } });
});

adminRoutes.get("/appointments", async (request, response) => {
  const search = typeof request.query.search === "string" ? request.query.search.trim() : "";
  const status = typeof request.query.status === "string" ? request.query.status : "all";
  if (status !== "all" && !["booked", "cancelled", "completed", "failed"].includes(status)) throw new HttpError(400, "Invalid appointment status filter.");
  const page = Math.max(1, Number.parseInt(request.query.page as string, 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(request.query.limit as string, 10) || 20));
  const filter: Record<string, unknown> = status === "all" ? {} : { status };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["patientName", "patientMobile", "bookingReference"].map((field) => ({ [field]: { $regex: escaped, $options: "i" } }));
  }
  const total = await Appointment.countDocuments(filter);
  const appointments = await Appointment.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate("doctorId", "name specialty")
    .populate("clinicId", "clinicName city")
    .lean();
  response.json({ success: true, data: { appointments, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});
adminRoutes.patch("/appointments/:id/status", async (request, response) => {
  const parsed = z.object({ status: z.enum(["booked", "cancelled", "completed", "failed"]) }).safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, "Invalid appointment status.");
  const appt = await Appointment.findById(idParam(String(request.params.id)));
  if (!appt) throw new HttpError(404, "Appointment not found.");
  appt.status = parsed.data.status;
  if (appt.status !== "booked") appt.activeBookingKey = undefined;
  await appt.save();
  const token = await Token.findOne({ appointmentId: appt._id });
  if (token) {
    token.status = appt.status === "completed" ? "completed" : appt.status === "cancelled" || appt.status === "failed" ? "cancelled" : "waiting";
    await token.save();
    publishTokenUpdate(request, token);
    await refreshQueuePositions(request, token.doctorId, token.appointmentDate);
  }
  response.json({ success: true, data: { id: String(appt._id), status: appt.status } });
});

adminRoutes.get("/patients", async (request, response) => {
  const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 80) : "";
  const page = Math.max(1, Number.parseInt(request.query.page as string, 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(request.query.limit as string, 10) || 20));
  const filter: Record<string, unknown> = {};
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = ["patientName", "patientMobile"].map((field) => ({ [field]: { $regex: escaped, $options: "i" } }));
  }
  const base: any[] = [
    { $match: filter },
    { $addFields: { patientKey: patientKeyExpr } },
  ];
  const group: any = {
    $group: {
      _id: "$patientKey",
      patientId: { $first: "$patientId" },
      name: { $first: "$patientName" },
      mobile: { $first: "$patientMobile" },
      appointments: { $sum: 1 },
      lastVisit: { $max: "$appointmentDate" },
      firstCreatedAt: { $min: "$createdAt" },
    },
  };
  const [patients, total] = await Promise.all([
    Appointment.aggregate([
      ...base,
      group,
      { $lookup: { from: "patients", localField: "patientId", foreignField: "_id", as: "patientDoc" } },
      { $addFields: { patientDoc: { $ifNull: [{ $arrayElemAt: ["$patientDoc", 0] }, null] } } },
      { $addFields: { needsReview: { $ifNull: ["$patientDoc.needsReview", false] } } },
      { $sort: { lastVisit: -1, firstCreatedAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $project: { _id: 0, id: "$_id", patientId: { $toString: "$patientId" }, name: 1, mobile: 1, appointments: 1, lastVisit: 1, needsReview: 1 } },
    ]),
    Appointment.aggregate([...base, { $group: { _id: "$patientKey" } }]).then((rows) => rows.length),
  ]);
  response.json({ success: true, data: { patients, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});
adminRoutes.get("/tokens", async (_request, response) => {
  const tokens = await Token.find().sort({ appointmentDate: -1, tokenNumber: 1 }).limit(300).populate("doctorId", "name").populate("clinicId", "clinicName").lean();
  response.json({ success: true, data: tokens });
});
