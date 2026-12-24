import { model, models, Schema, Types } from "mongoose";

export interface DoctorRecord {
  userId?: Types.ObjectId;
  name: string;
  specialty?: string;
  qualification?: string;
  yearsExperience?: number;
  competencies?: string[];
  clinicId?: Types.ObjectId;
  profileImageUrl?: string;
  timings?: string;
  workingDays?: number[];
  opdSessions?: { startTime: string; endTime: string }[];
  consultationFee?: number;
  isOpen: boolean;
  isManuallyClosed: boolean;
  isPaused: boolean;
  verified: boolean;
  listingStatus: "published" | "pending" | "hidden";
}

const opdSessionSchema = new Schema(
  {
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  },
  { _id: false },
);

const doctorSchema = new Schema<DoctorRecord>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    specialty: { type: String, trim: true, maxlength: 100 },
    qualification: { type: String, trim: true, maxlength: 200 },
    yearsExperience: { type: Number, min: 0, max: 80 },
    competencies: { type: [{ type: String, trim: true, maxlength: 100 }], default: undefined },
    clinicId: { type: Schema.Types.ObjectId, ref: "Clinic" },
    profileImageUrl: { type: String, trim: true, maxlength: 500, match: /^https:\/\/\S+$/i },
    timings: { type: String, trim: true, maxlength: 100 },
    workingDays: { type: [{ type: Number, min: 0, max: 6 }], default: undefined },
    opdSessions: { type: [opdSessionSchema], default: undefined },
    consultationFee: { type: Number, min: 0 },
    isOpen: { type: Boolean, default: false, required: true },
    isManuallyClosed: { type: Boolean, default: false, required: true },
    isPaused: { type: Boolean, default: false, required: true },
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
