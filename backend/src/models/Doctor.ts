import { model, models, Schema, Types } from "mongoose";

export interface DoctorRecord {
  userId?: Types.ObjectId;
  name: string;
  specialty?: string;
  clinicId?: Types.ObjectId;
  profileImageUrl?: string;
  timings?: string;
  consultationFee?: number;
  isOpen: boolean;
  verified: boolean;
  listingStatus: "published" | "pending" | "hidden";
}

const doctorSchema = new Schema<DoctorRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    specialty: { type: String, trim: true, maxlength: 100 },
    clinicId: { type: Schema.Types.ObjectId, ref: "Clinic" },
    profileImageUrl: { type: String, trim: true, maxlength: 500, match: /^https:\/\/\S+$/i },
    timings: { type: String, trim: true, maxlength: 100 },
    consultationFee: { type: Number, min: 0 },
    isOpen: { type: Boolean, default: false, required: true },
    verified: { type: Boolean, default: false, required: true },
    listingStatus: { type: String, enum: ["published", "pending", "hidden"], default: "pending", required: true },
  },
  { timestamps: true },
);

doctorSchema.pre("validate", function () {
  if (this.listingStatus !== "published") return;
  if (!this.specialty) this.invalidate("specialty", "A published doctor must have a specialty.");
  if (!this.clinicId) this.invalidate("clinicId", "A published doctor must be associated with a clinic.");
  if (!this.timings) this.invalidate("timings", "A published doctor must have OPD timings.");
  if (this.consultationFee === undefined) this.invalidate("consultationFee", "A published doctor must have a consultation fee.");
});

doctorSchema.index({ userId: 1 }, { unique: true, sparse: true });
doctorSchema.index({ listingStatus: 1, specialty: 1, clinicId: 1 });
doctorSchema.index({ name: "text", specialty: "text" });

export const Doctor = models.Doctor ?? model<DoctorRecord>("Doctor", doctorSchema);
