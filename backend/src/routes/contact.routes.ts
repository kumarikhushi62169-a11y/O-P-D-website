import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { HttpError } from "../errors/HttpError";
import { requireAuth, requireRole } from "../middleware/auth";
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

const inquiryListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(["all", "new", "in-progress", "resolved"]).default("all"),
});

const inquiryStatusSchema = z.object({
  status: z.enum(["new", "in-progress", "resolved"]),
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

contactRoutes.get("/", requireAuth, requireRole("admin"), async (request, response) => {
  const parsed = inquiryListSchema.safeParse(request.query);
  if (!parsed.success) throw new HttpError(400, "Invalid inquiry list options.");

  const { page, limit, status } = parsed.data;
  const filter = status === "all" ? {} : { status };
  const [inquiries, total, allCount, newCount, inProgressCount, resolvedCount] = await Promise.all([
    ContactInquiry.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    ContactInquiry.countDocuments(filter),
    ContactInquiry.countDocuments(),
    ContactInquiry.countDocuments({ status: "new" }),
    ContactInquiry.countDocuments({ status: "in-progress" }),
    ContactInquiry.countDocuments({ status: "resolved" }),
  ]);

  response.json({
    success: true,
    data: {
      inquiries: inquiries.map((inquiry) => ({
        id: String(inquiry._id),
        name: inquiry.name,
        email: inquiry.email,
        phone: inquiry.phone ?? "",
        category: inquiry.category,
        subject: inquiry.subject,
        message: inquiry.message,
        status: inquiry.status,
        createdAt: inquiry.createdAt?.toISOString() ?? null,
      })),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      counts: {
        all: allCount,
        new: newCount,
        inProgress: inProgressCount,
        resolved: resolvedCount,
      },
    },
  });
});

contactRoutes.patch("/:inquiryId/status", requireAuth, requireRole("admin"), async (request, response) => {
  const parsed = inquiryStatusSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, "Invalid inquiry status.");

  const inquiryId = String(request.params.inquiryId);
  if (!Types.ObjectId.isValid(inquiryId)) throw new HttpError(400, "Invalid inquiry ID.");

  const inquiry = await ContactInquiry.findByIdAndUpdate(
    inquiryId,
    { $set: { status: parsed.data.status } },
    { new: true, runValidators: true },
  ).lean();
  if (!inquiry) throw new HttpError(404, "Contact inquiry was not found.");

  response.json({ success: true, data: { id: String(inquiry._id), status: inquiry.status } });
});
