import bcrypt from "bcryptjs";
import { Response, Router } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env";
import { HttpError } from "../errors/HttpError";
import { requireAuth } from "../middleware/auth";
import { Doctor } from "../models/Doctor";
import { User, UserRole } from "../models/User";

export const authRoutes = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many login attempts. Please try again after 15 minutes." },
});

const nameSchema = z.string().trim().min(2, "Enter your full name.").max(120);
const mobileSchema = z.string().trim().regex(/^\+?[0-9\s()-]{10,18}$/, "Enter a valid mobile number.");
const emailSchema = z.union([z.string().trim().email().max(254), z.literal("")]).optional();
const passwordSchema = z.string().min(8, "Password must contain at least 8 characters.").max(72);
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date of birth.").refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}, "Enter a valid date of birth.");
const patientDobOrAgeSchema = z.union([
  z.string().trim(),
  z.undefined(),
]).transform((value, context) => {
  if (!value) return undefined;

  if (/^\d{1,3}$/.test(value)) {
    if (Number(value) <= 130) return value;
    context.addIssue({ code: "custom", message: "Enter an age from 0 to 130 years." });
    return z.NEVER;
  }

  // The registration form is commonly filled with the Indian DD/MM/YYYY format.
  const dayFirstDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const normalizedDate = dayFirstDate
    ? `${dayFirstDate[3]}-${dayFirstDate[2]}-${dayFirstDate[1]}`
    : value;
  const parsedDate = dateSchema.safeParse(normalizedDate);
  if (parsedDate.success) return parsedDate.data;

  context.addIssue({
    code: "custom",
    message: "Enter date as DD/MM/YYYY or YYYY-MM-DD, or enter age from 0 to 130.",
  });
  return z.NEVER;
});
const genderSchema = z.enum(["Female", "Male", "Other"]);

const patientRegistrationSchema = z.object({
  name: nameSchema,
  mobile: mobileSchema,
  email: emailSchema,
  dob: patientDobOrAgeSchema,
  gender: genderSchema,
  password: passwordSchema,
  privacyConsent: z.literal(true, "Please consent to the processing of your registration information."),
});

const doctorRegistrationSchema = z.object({
  name: nameSchema,
  mobile: mobileSchema,
  email: z.string().trim().email("Enter a valid email address.").max(254),
  dob: dateSchema,
  gender: genderSchema,
  password: passwordSchema,
});

const loginSchema = z.object({
  identity: z.string().trim().min(1, "Enter your mobile number or email."),
  password: z.string().min(1, "Enter your password.").max(72),
});

function normalizeMobile(value: string): string {
  return value.replace(/\D/g, "");
}

function normalizeEmail(value?: string): string | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized || undefined;
}

function createAuthToken(userId: string, role: UserRole): string {
  return jwt.sign({ role }, env.jwtSecret, {
    subject: userId,
    expiresIn: env.jwtExpiresInSeconds,
  });
}

function setAuthCookie(token: string, response: Response): void {
  response.cookie("mkite_token", token, {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: env.nodeEnv === "production" ? "none" : "lax",
    maxAge: env.jwtExpiresInSeconds * 1000,
    path: "/",
  });
}

function publicUser(user: { _id: unknown; name: string; email?: string; mobile?: string; role: UserRole }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
  };
}

authRoutes.post("/register/patient", async (request, response) => {
  const parsed = patientRegistrationSchema.safeParse(request.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const fieldLabels: Record<string, string> = {
      name: "Full name",
      mobile: "Mobile number",
      email: "Email",
      dob: "Date of birth or age",
      gender: "Gender",
      password: "Password",
      privacyConsent: "Consent",
    };
    const field = typeof issue?.path[0] === "string" ? issue.path[0] : undefined;
    const label = field ? fieldLabels[field] : undefined;
    const detail = issue?.message === "Invalid input" || issue?.message === "Invalid option"
      ? "is invalid. Please check this field."
      : issue?.message ?? "is invalid. Please check this field.";
    throw new HttpError(400, label ? `${label}: ${detail}` : detail);
  }

  const data = parsed.data;
  const dobIsAge = Boolean(data.dob && /^\d{1,3}$/.test(data.dob));
  const user = await User.create({
    name: data.name,
    mobile: normalizeMobile(data.mobile),
    email: normalizeEmail(data.email),
    passwordHash: await bcrypt.hash(data.password, 12),
    role: "patient",
    dateOfBirth: data.dob && !dobIsAge ? new Date(`${data.dob}T00:00:00.000Z`) : undefined,
    age: dobIsAge ? Number(data.dob) : undefined,
    gender: data.gender,
    privacyConsentAt: new Date(),
  });

  response.status(201).json({ success: true, data: { user: publicUser(user) } });
});

authRoutes.post("/register/doctor", async (request, response) => {
  const parsed = doctorRegistrationSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid registration details.");

  const data = parsed.data;
  const user = await User.create({
    name: data.name,
    mobile: normalizeMobile(data.mobile),
    email: normalizeEmail(data.email),
    passwordHash: await bcrypt.hash(data.password, 12),
    role: "doctor",
    status: "active",
    dateOfBirth: new Date(`${data.dob}T00:00:00.000Z`),
    gender: data.gender,
  });

  try {
    await Doctor.create({ userId: user._id, name: user.name, listingStatus: "pending" });
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }

  response.status(201).json({
    success: true,
    message: "Registration received. Your doctor profile is pending clinic and specialty details.",
    data: { user: publicUser(user), profileStatus: "pending" },
  });
});

authRoutes.post("/admin/login", loginLimiter, async (request, response) => {
  const parsed = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(72),
  }).safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, "Enter a valid email address and password.");

  const user = await User.findOne({ email: parsed.data.email.toLowerCase(), role: "admin" }).select("+passwordHash");
  if (!user || user.status !== "active" || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    throw new HttpError(401, "The email or password is incorrect.");
  }

  setAuthCookie(createAuthToken(String(user._id), user.role), response);
  response.json({ success: true, data: { user: publicUser(user) } });
});

authRoutes.post("/login", loginLimiter, async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid login details.");

  const identity = parsed.data.identity.trim();
  const userQuery = identity.includes("@")
    ? { email: identity.toLowerCase() }
    : { mobile: normalizeMobile(identity) };
  const user = await User.findOne(userQuery).select("+passwordHash");

  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    throw new HttpError(401, "The mobile/email or password is incorrect.");
  }
  if (user.status !== "active") throw new HttpError(403, "This account is currently unavailable.");

  setAuthCookie(createAuthToken(String(user._id), user.role), response);
  response.json({ success: true, data: { user: publicUser(user) } });
});

authRoutes.post("/logout", (_request, response) => {
  response.clearCookie("mkite_token", {
    httpOnly: true,
    secure: env.nodeEnv === "production",
    sameSite: env.nodeEnv === "production" ? "none" : "lax",
    path: "/",
  });
  response.json({ success: true, data: { loggedOut: true } });
});

authRoutes.get("/me", requireAuth, async (request, response) => {
  const user = await User.findById(request.auth?.userId);
  if (!user || user.status !== "active") throw new HttpError(401, "Your account is unavailable.");
  response.json({ success: true, data: { user: publicUser(user) } });
});
