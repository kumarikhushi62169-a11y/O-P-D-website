import { Router } from "express";
import { z } from "zod";
import { HttpError } from "../errors/HttpError";
import { ContactInquiry } from "../models/ContactInquiry";

export const contactRoutes = Router();

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  phone: z.union([
    z.literal(""),
    z.string().trim().regex(/^\+?[0-9\s()-]{10,18}$/, "Enter a valid phone number.").max(18),
  ]).optional(),
  category: z.enum(["General Inquiry", "Support", "Report a Bug", "Feature Request", "Complaint", "Other"]),
  subject: z.string().trim().min(2, "Enter a subject.").max(160),
  message: z.string().trim().min(10, "Message must contain at least 10 characters.").max(2000),
});

contactRoutes.post("/", async (request, response) => {
  const parsed = contactSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid contact details.");

  const data = parsed.data;
  await ContactInquiry.create({
    ...data,
    email: data.email.toLowerCase(),
    phone: data.phone?.trim() || undefined,
  });

  response.status(201).json({ success: true, data: { submitted: true } });
});
