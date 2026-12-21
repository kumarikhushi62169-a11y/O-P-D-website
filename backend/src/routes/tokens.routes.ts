import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../errors/HttpError";
import { requireAuth, requireRole } from "../middleware/auth";
import { Appointment } from "../models/Appointment";
import { Clinic } from "../models/Clinic";
import { Doctor } from "../models/Doctor";
import { Token } from "../models/Token";
import { publishTokenUpdate } from "../realtime/queue";
import { refreshQueuePositions } from "../services/queue.service";

export const tokenRoutes = Router();

const statusSchema = z.object({ status: z.enum(["serving", "completed"]) });
const referencePattern = /^BK-[A-F0-9]{20}$/i;

tokenRoutes.get("/:reference", async (request, response) => {
  const reference = String(request.params.reference).toUpperCase();
  if (!referencePattern.test(reference)) throw new HttpError(400, "Enter a valid booking reference.");

  const token = await Token.findOne({ bookingReference: reference }).lean();
  if (!token) throw new HttpError(404, "No token was found for this booking reference.");

  const [doctor, clinic] = await Promise.all([
    Doctor.findById(token.doctorId).select("name").lean(),
    Clinic.findById(token.clinicId).select("clinicName").lean(),
  ]);
  const queuePosition = ["waiting", "serving"].includes(token.status)
    ? await Token.countDocuments({
      doctorId: token.doctorId,
      appointmentDate: token.appointmentDate,
      status: { $in: ["waiting", "serving"] },
      tokenNumber: { $lte: token.tokenNumber },
    })
    : 0;
  const estimatedWaitMinutes = Math.max(0, queuePosition - 1) * 15;

  response.json({
    success: true,
    data: {
      doctorId: String(token.doctorId),
      bookingReference: token.bookingReference,
      tokenNumber: token.tokenNumber,
      tokenLabel: `A-${String(token.tokenNumber).padStart(3, "0")}`,
      appointmentDate: token.appointmentDate,
      status: token.status,
      queuePosition,
      estimatedWaitMinutes,
      doctorName: doctor?.name ?? "Doctor",
      clinicName: clinic?.clinicName ?? "Clinic",
    },
  });
});

tokenRoutes.patch("/:reference/status", requireAuth, requireRole("doctor", "admin"), async (request, response) => {
  const parsed = statusSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid token status.");

  const reference = String(request.params.reference).toUpperCase();
  if (!referencePattern.test(reference)) throw new HttpError(400, "Enter a valid booking reference.");
  const token = await Token.findOne({ bookingReference: reference });
  if (!token) throw new HttpError(404, "Token was not found.");

  if (request.auth?.role === "doctor") {
    const doctor = await Doctor.findOne({ _id: token.doctorId, userId: request.auth.userId });
    if (!doctor) throw new HttpError(403, "You cannot update this doctor's queue.");
  }

  if (!["waiting", "serving"].includes(token.status)) {
    throw new HttpError(409, "This token is no longer active.");
  }

  token.status = parsed.data.status;
  if (token.status === "completed") {
    token.queuePosition = 0;
    token.estimatedWaitMinutes = 0;
  }
  await token.save();

  if (token.status === "completed") {
    await Appointment.updateOne(
      { _id: token.appointmentId },
      { $set: { status: "completed" }, $unset: { activeBookingKey: 1 } },
    );
  }

  publishTokenUpdate(request, token);
  await refreshQueuePositions(request, token.doctorId, token.appointmentDate);
  response.json({ success: true, data: { bookingReference: token.bookingReference, status: token.status } });
});
