import { model, models, Schema } from "mongoose";

export type InquiryCategory =
  | "General Inquiry"
  | "Support"
  | "Report a Bug"
  | "Feature Request"
  | "Complaint"
  | "Other";

export interface ContactInquiryRecord {
  name: string;
  email: string;
  phone?: string;
  category: InquiryCategory;
  subject: string;
  message: string;
  status: "new" | "in-progress" | "resolved";
  createdAt?: Date;
  updatedAt?: Date;
}

const contactInquirySchema = new Schema<ContactInquiryRecord>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 18 },
    category: {
      type: String,
      enum: ["General Inquiry", "Support", "Report a Bug", "Feature Request", "Complaint", "Other"],
      required: true,
    },
    subject: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    status: { type: String, enum: ["new", "in-progress", "resolved"], default: "new", required: true },
  },
  { timestamps: true },
);

contactInquirySchema.index({ createdAt: -1 });

export const ContactInquiry = models.ContactInquiry ?? model<ContactInquiryRecord>("ContactInquiry", contactInquirySchema);
