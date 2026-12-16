import { Router } from "express";
import { HttpError } from "../errors/HttpError";
import { Clinic } from "../models/Clinic";
import { Doctor } from "../models/Doctor";
import { Token } from "../models/Token";

export const tokenRoutes = Router();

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
