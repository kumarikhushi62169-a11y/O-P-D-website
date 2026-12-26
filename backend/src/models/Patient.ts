import { model, models, Schema, Types } from "mongoose";

export interface PatientRecord {
  name: string;
  mobile: string;
  country?: string;
  countryCode?: string;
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
    mobile: { type: String, required: true, trim: true, minlength: 7, maxlength: 16 },
    country: { type: String, trim: true, uppercase: true, minlength: 2, maxlength: 2 },
    countryCode: { type: String, trim: true, match: /^\+\d{1,3}$/ },
    identityKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    needsReview: { type: Boolean, default: false },
    reviewReason: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true },
);

export const Patient = models.Patient ?? model<PatientRecord>("Patient", patientSchema);
