import { Router } from "express";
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
import { getOpdScheduleStatus } from "../utils/opdSchedule";
import {
  appointmentListQuerySchema,
  appointmentStatusSchema,
  clinicCreateSchema,
  clinicUpdateSchema,
  doctorCreateSchema,
  doctorUpdateSchema,
  opdStatusSchema,
  parseSchema,
  patientListQuerySchema,
  tokenListQuerySchema,
} from "../validation/forms";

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

const idParam = (id: string): string => {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new HttpError(400, "Invalid record ID.");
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
  const servingTokens = await Token.find({ appointmentDate: indiaDateOffset(0), status: "serving" })
    .select("doctorId tokenNumber bookingReference queuePosition")
    .lean();
  const servingByDoctor = new Map(servingTokens.map((token) => [String(token.doctorId), token]));
  const doctorsWithServing = doctors.map((doctor) => {
    const serving = servingByDoctor.get(String(doctor._id));
    const opdStatus = getOpdScheduleStatus(doctor);
    return {
      ...doctor,
      isOpen: opdStatus === "open",
      opdStatus,
      servingToken: serving
        ? { tokenNumber: serving.tokenNumber, bookingReference: serving.bookingReference, queuePosition: serving.queuePosition }
        : null,
    };
  });
  response.json({ success: true, data: doctorsWithServing });
});
adminRoutes.post("/doctors", async (request, response) => {
  const data = parseSchema(doctorCreateSchema, request.body);
  if (!(await Clinic.exists({ _id: data.clinicId }))) throw new HttpError(400, "Selected clinic does not exist.");
  const doctor = await Doctor.create({ ...data, clinicId: data.clinicId, profileImageUrl: data.profileImageUrl || undefined });
  response.status(201).json({ success: true, data: doctor });
});
adminRoutes.patch("/doctors/:id", async (request, response) => {
  const data = parseSchema(doctorUpdateSchema, request.body);
  const raw = (request.body ?? {}) as Record<string, unknown>;
  const values: Record<string, unknown> = {};
  const unsetValues: Record<string, 1> = {};
  for (const key of Object.keys(raw)) {
    if (key === "clinicId") {
      if (raw.clinicId === "") unsetValues.clinicId = 1;
      else values.clinicId = data.clinicId;
    } else if (key === "profileImageUrl") {
      if (raw.profileImageUrl === "") unsetValues.profileImageUrl = 1;
      else values.profileImageUrl = data.profileImageUrl;
    } else if (key === "yearsExperience") {
      if (raw.yearsExperience === "" || raw.yearsExperience === null) unsetValues.yearsExperience = 1;
      else values.yearsExperience = data.yearsExperience;
    } else if (key in data) {
      values[key] = (data as Record<string, unknown>)[key];
    }
  }
  if (values.clinicId !== undefined && !(await Clinic.exists({ _id: values.clinicId }))) {
    throw new HttpError(400, "Selected clinic does not exist.");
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

adminRoutes.patch("/doctors/:id/opd-status", async (request, response) => {
  const id = idParam(String(request.params.id));
  const data = parseSchema(opdStatusSchema, request.body);

  const doctor = await Doctor.findById(id);
  if (!doctor) throw new HttpError(404, "Doctor not found.");

  if (data.isOpen !== undefined) {
    doctor.isOpen = data.isOpen;
    doctor.isManuallyClosed = !data.isOpen;
  }
  if (data.isPaused !== undefined) doctor.isPaused = data.isPaused;
  await doctor.save();

  const opdStatus = getOpdScheduleStatus(doctor);
  response.json({ success: true, data: { id: String(doctor._id), isOpen: opdStatus === "open", isPaused: doctor.isPaused, opdStatus } });
});

adminRoutes.post("/doctors/:id/call-next", async (request, response) => {
  const id = idParam(String(request.params.id));
  const doctor = await Doctor.findOne({ _id: id, listingStatus: "published" });
  if (!doctor) throw new HttpError(404, "Doctor not found.");
  const opdStatus = getOpdScheduleStatus(doctor);
  if (opdStatus === "closed") throw new HttpError(409, "OPD is currently closed.");
  if (opdStatus === "paused") throw new HttpError(409, "OPD is currently paused.");
  if (opdStatus === "unavailable") throw new HttpError(409, "This doctor's OPD schedule is not available.");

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
  const data = parseSchema(clinicCreateSchema, request.body);
  const clinic = await Clinic.create({ ...data, normalizedName: data.clinicName.toLowerCase() });
  response.status(201).json({ success: true, data: clinic });
});
adminRoutes.patch("/clinics/:id", async (request, response) => {
  const data = parseSchema(clinicUpdateSchema, request.body);
  const raw = (request.body ?? {}) as Record<string, unknown>;
  const values: Record<string, unknown> = {};
  for (const key of Object.keys(raw)) {
    if (key in data) values[key] = (data as Record<string, unknown>)[key];
  }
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
  const query = parseSchema(appointmentListQuerySchema, request.query);
  const search = query.search ?? "";
  const status = query.status;
  const page = query.page;
  const limit = query.limit;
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
  const data = parseSchema(appointmentStatusSchema, request.body);
  const appt = await Appointment.findById(idParam(String(request.params.id)));
  if (!appt) throw new HttpError(404, "Appointment not found.");
  appt.status = data.status;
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
  const query = parseSchema(patientListQuerySchema, request.query);
  const search = (query.search ?? "").slice(0, 80);
  const page = query.page;
  const limit = query.limit;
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
adminRoutes.get("/tokens", async (request, response) => {
  const { page, limit } = parseSchema(tokenListQuerySchema, request.query);
  const [tokens, total] = await Promise.all([
    Token.find().sort({ appointmentDate: -1, tokenNumber: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("doctorId", "name")
      .populate("clinicId", "clinicName")
      .lean(),
    Token.countDocuments(),
  ]);
  response.json({ success: true, data: { tokens, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
});
