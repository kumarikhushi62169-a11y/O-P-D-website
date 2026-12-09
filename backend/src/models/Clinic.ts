import { model, models, Schema } from "mongoose";

export interface ClinicRecord {
  clinicName: string;
  normalizedName: string;
  address?: string;
  city: string;
  state?: string;
  pincode?: string;
  contactPhone?: string;
  registrationStatus: "approved" | "pending" | "rejected";
}

const clinicSchema = new Schema<ClinicRecord>(
  {
    clinicName: { type: String, required: true, trim: true, maxlength: 160 },
    normalizedName: { type: String, required: true, trim: true, lowercase: true },
    address: { type: String, trim: true, maxlength: 300 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, trim: true, maxlength: 100 },
    pincode: { type: String, trim: true, maxlength: 10 },
    contactPhone: { type: String, trim: true, maxlength: 15 },
    registrationStatus: { type: String, enum: ["approved", "pending", "rejected"], required: true },
  },
  { timestamps: true },
);

clinicSchema.index({ normalizedName: 1, city: 1 }, { unique: true });

export const Clinic = models.Clinic ?? model<ClinicRecord>("Clinic", clinicSchema);
