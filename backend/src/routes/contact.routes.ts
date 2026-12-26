import { Router } from "express";
import rateLimit from "express-rate-limit";
import { HttpError } from "../errors/HttpError";
import { requireAuth, requireRole } from "../middleware/auth";
import { ContactInquiry } from "../models/ContactInquiry";
import { objectId24 } from "../validation/fieldRules";
import { contactSubmitSchema, inquiryListSchema, inquiryStatusSchema, parseSchema } from "../validation/forms";

export const contactRoutes = Router();

const contactSubmissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many contact submissions. Please try again later." },
});

contactRoutes.post("/", contactSubmissionLimiter, async (request, response) => {
  const data = parseSchema(contactSubmitSchema, request.body);
  if (data.website) throw new HttpError(400, "Submission rejected.");

  await ContactInquiry.create({
    name: data.name,
    email: data.email.toLowerCase(),
    phone: data.phone,
    category: data.category,
    subject: data.subject,
    message: data.message,
  });

  response.status(201).json({ success: true, data: { submitted: true } });
});

contactRoutes.get("/", requireAuth, requireRole("admin"), async (request, response) => {
  const { page, limit, status } = parseSchema(inquiryListSchema, request.query);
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
  const { status } = parseSchema(inquiryStatusSchema, request.body);
  const inquiryId = parseSchema(objectId24, String(request.params.inquiryId));

  const inquiry = await ContactInquiry.findByIdAndUpdate(
    inquiryId,
    { $set: { status } },
    { new: true, runValidators: true },
  ).lean();
  if (!inquiry) throw new HttpError(404, "Contact inquiry was not found.");

  response.json({ success: true, data: { id: String(inquiry._id), status: inquiry.status } });
});
