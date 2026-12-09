import { model, models, Schema, Types } from "mongoose";

export interface AppointmentRecord {
  patientUserId?: Types.ObjectId;
  doctorId: Types.ObjectId;
  clinicId: Types.ObjectId;
  patientName: string;
  patientMobile: string;
  patientAge?: number;
  patientAgeUnit?: "Days" | "Months" | "Years";
  patientAddress?: string;
  appointmentDate: string;
  bookingReference: string;
  activeBookingKey?: string;
  privacyConsentAt: Date;
  status: "booked" | "cancelled" | "completed" | "failed";
}

const appointmentSchema = new Schema<AppointmentRecord>(
  {
    patientUserId: { type: Schema.Types.ObjectId, ref: "User" },
    doctorId: { type: Schema.Types.ObjectId, ref: "Doctor", required: true },
    clinicId: { type: Schema.Types.ObjectId, ref: "Clinic", required: true },
    patientName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    patientMobile: { type: String, required: true, trim: true, minlength: 10, maxlength: 15 },
    patientAge: { type: Number, min: 0, max: 130 },
    patientAgeUnit: { type: String, enum: ["Days", "Months", "Years"] },
    patientAddress: { type: String, trim: true, maxlength: 300 },
    appointmentDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    bookingReference: { type: String, required: true, unique: true, index: true },
    activeBookingKey: { type: String },
    privacyConsentAt: { type: Date, required: true },
    status: { type: String, enum: ["booked", "cancelled", "completed", "failed"], default: "booked", required: true },
  },
  { timestamps: true },
);

appointmentSchema.index({ activeBookingKey: 1 }, { unique: true, sparse: true });
appointmentSchema.index({ doctorId: 1, appointmentDate: 1, status: 1 });

export const Appointment = models.Appointment ?? model<AppointmentRecord>("Appointment", appointmentSchema);
