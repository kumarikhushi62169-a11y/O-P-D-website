import { model, models, Schema, Types } from "mongoose";

export interface AppointmentRecord {
  patientId?: Types.ObjectId;
  patientUserId?: Types.ObjectId;
  doctorId: Types.ObjectId;
  clinicId: Types.ObjectId;
  patientName: string;
  patientMobile: string;
  patientCountry?: string;
  patientCountryCode?: string;
  patientAge?: number;
  patientAgeUnit?: "Days" | "Months" | "Years";
  patientAddress?: string;
  appointmentDate: string;
  bookingReference: string;
  activeBookingKey?: string;
  identityStatus?: "linked" | "needs_review";
  privacyConsentAt: Date;
  status: "booked" | "cancelled" | "completed" | "failed";
}

const appointmentSchema = new Schema<AppointmentRecord>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", index: true },
    patientUserId: { type: Schema.Types.ObjectId, ref: "User" },
    doctorId: { type: Schema.Types.ObjectId, ref: "Doctor", required: true },
    clinicId: { type: Schema.Types.ObjectId, ref: "Clinic", required: true },
    patientName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    patientMobile: { type: String, required: true, trim: true, minlength: 7, maxlength: 16 },
    patientCountry: { type: String, trim: true, uppercase: true, minlength: 2, maxlength: 2 },
    patientCountryCode: { type: String, trim: true, match: /^\+\d{1,3}$/ },
    patientAge: { type: Number, min: 0, max: 130 },
    patientAgeUnit: { type: String, enum: ["Days", "Months", "Years"] },
    patientAddress: { type: String, trim: true, maxlength: 300 },
    appointmentDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    bookingReference: { type: String, required: true, unique: true, index: true },
    activeBookingKey: { type: String },
    identityStatus: { type: String, enum: ["linked", "needs_review"] },
    privacyConsentAt: { type: Date, required: true },
    status: { type: String, enum: ["booked", "cancelled", "completed", "failed"], default: "booked", required: true },
  },
  { timestamps: true },
);

// Multiple appointments by the same patient (even same doctor/date) must remain
// separate records, so the slot key is NOT unique.
appointmentSchema.index({ activeBookingKey: 1 });
appointmentSchema.index({ doctorId: 1, appointmentDate: 1, status: 1 });
appointmentSchema.index({ patientId: 1, createdAt: -1 });

export const Appointment = models.Appointment ?? model<AppointmentRecord>("Appointment", appointmentSchema);
