import bcrypt from "bcryptjs";
import { Response, Router } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { adminLoginSchema, doctorRegistrationSchema, loginSchema, patientRegistrationSchema, parseSchema } from "../validation/forms";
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
  const data = parseSchema(patientRegistrationSchema, request.body);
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
  const data = parseSchema(doctorRegistrationSchema, request.body);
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
  const data = parseSchema(adminLoginSchema, request.body);

  const user = await User.findOne({ email: data.email.toLowerCase(), role: "admin" }).select("+passwordHash");
  if (!user || user.status !== "active" || !(await bcrypt.compare(data.password, user.passwordHash))) {
    throw new HttpError(401, "The email or password is incorrect.");
  }

  setAuthCookie(createAuthToken(String(user._id), user.role), response);
  response.json({ success: true, data: { user: publicUser(user) } });
});

authRoutes.post("/login", loginLimiter, async (request, response) => {
  const data = parseSchema(loginSchema, request.body);

  const identity = data.identity.trim();
  const userQuery = identity.includes("@")
    ? { email: identity.toLowerCase() }
    : { mobile: normalizeMobile(identity) };
  const user = await User.findOne(userQuery).select("+passwordHash");

  if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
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
