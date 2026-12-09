import { Request } from "express";
import { Server } from "socket.io";
import { TokenRecord } from "../models/Token";

type QueueToken = Pick<
  TokenRecord,
  "bookingReference" | "appointmentDate" | "tokenNumber" | "queuePosition" | "estimatedWaitMinutes" | "status"
>;

export function publishTokenUpdate(request: Request, token: QueueToken): void {
  const io = request.app.get("io") as Server | undefined;
  io?.to(`token:${token.bookingReference}`).emit("token:update", token);
}
