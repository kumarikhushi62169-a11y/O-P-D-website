import { Request } from "express";
import { Types } from "mongoose";
import { Token } from "../models/Token";
import { publishTokenUpdate } from "../realtime/queue";

export async function refreshQueuePositions(
  request: Request,
  doctorId: Types.ObjectId,
  appointmentDate: string,
): Promise<void> {
  const activeTokens = await Token.find({
    doctorId,
    appointmentDate,
    status: { $in: ["waiting", "serving"] },
  }).sort({ tokenNumber: 1 });

  if (activeTokens.length === 0) return;

  await Token.bulkWrite(activeTokens.map((token, index) => ({
    updateOne: {
      filter: { _id: token._id },
      update: {
        $set: {
          queuePosition: index + 1,
          estimatedWaitMinutes: index * 15,
        },
      },
    },
  })));

  activeTokens.forEach((token, index) => {
    token.queuePosition = index + 1;
    token.estimatedWaitMinutes = index * 15;
    publishTokenUpdate(request, token);
  });
}
