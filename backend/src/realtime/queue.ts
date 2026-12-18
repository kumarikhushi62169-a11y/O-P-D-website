import { Request } from "express";
import { Server } from "socket.io";
import { TokenRecord } from "../models/Token";

type QueueToken = Pick<
  TokenRecord,
  "doctorId" | "clinicId" | "bookingReference" | "appointmentDate" | "tokenNumber" | "queuePosition" | "estimatedWaitMinutes" | "status"
>;

export function publishTokenUpdate(request: Request, token: QueueToken): void {
  const io = request.app.get("io") as Server | undefined;
  io?.to(`token:${token.bookingReference}`).emit("token:update", token);
  io?.to(`doctor:${String(token.doctorId)}:clinic:${String(token.clinicId)}`).emit("doctor:queue:update", {
    doctorId: String(token.doctorId),
    clinicId: String(token.clinicId),
    appointmentDate: token.appointmentDate,
    tokenNumber: token.tokenNumber,
    status: token.status,
  });
}
