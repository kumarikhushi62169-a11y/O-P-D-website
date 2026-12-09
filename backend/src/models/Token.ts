import { model, models, Schema, Types } from "mongoose";

export type TokenStatus = "waiting" | "serving" | "completed" | "cancelled";

export interface TokenRecord {
  appointmentId: Types.ObjectId;
  doctorId: Types.ObjectId;
  clinicId: Types.ObjectId;
  appointmentDate: string;
  bookingReference: string;
  tokenNumber: number;
  queuePosition: number;
  estimatedWaitMinutes: number;
  status: TokenStatus;
}

const tokenSchema = new Schema<TokenRecord>(
  {
    appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment", required: true, unique: true },
    doctorId: { type: Schema.Types.ObjectId, ref: "Doctor", required: true },
    clinicId: { type: Schema.Types.ObjectId, ref: "Clinic", required: true },
    appointmentDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    bookingReference: { type: String, required: true, unique: true },
    tokenNumber: { type: Number, required: true, min: 1 },
    queuePosition: { type: Number, required: true, min: 0 },
    estimatedWaitMinutes: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["waiting", "serving", "completed", "cancelled"], default: "waiting", required: true },
  },
  { timestamps: true },
);

tokenSchema.index({ doctorId: 1, appointmentDate: 1, tokenNumber: 1 }, { unique: true });
tokenSchema.index({ bookingReference: 1, status: 1 });

export const Token = models.Token ?? model<TokenRecord>("Token", tokenSchema);
