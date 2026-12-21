import { model, models, Schema, Types } from "mongoose";

export interface PatientRecord {
  name: string;
  mobile: string;
  identityKey: string;
  userId?: Types.ObjectId;
  needsReview: boolean;
  reviewReason?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const patientSchema = new Schema<PatientRecord>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    mobile: { type: String, required: true, trim: true, minlength: 10, maxlength: 15 },
    identityKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    needsReview: { type: Boolean, default: false },
    reviewReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
);

export const Patient = models.Patient ?? model<PatientRecord>("Patient", patientSchema);