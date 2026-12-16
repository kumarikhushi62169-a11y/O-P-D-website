import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDatabase } from "../config/database";
import { User } from "../models/User";

const adminSetupSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  mobile: z.string().trim().regex(/^\+?[0-9\s()-]{10,18}$/).transform((value) => value.replace(/\D/g, "")),
  password: z.string().min(12).max(72).refine((value) => !/^(change|replace)-/i.test(value)),
});

async function createAdmin(): Promise<void> {
  const parsed = adminSetupSchema.safeParse({
    email: process.env.ADMIN_EMAIL,
    mobile: process.env.ADMIN_MOBILE,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    throw new Error("Set a valid ADMIN_EMAIL, ADMIN_MOBILE, and unique ADMIN_PASSWORD (12-72 characters) in backend/.env before running this command.");
  }

  await connectDatabase();

  const existingUser = await User.findOne({ email: parsed.data.email }).select("role").lean();
  if (existingUser && existingUser.role !== "admin") {
    throw new Error("That email already belongs to a non-admin account. Choose a separate admin email.");
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const admin = await User.findOneAndUpdate(
    { email: parsed.data.email },
    {
      $set: {
        name: "MKite Administrator",
        email: parsed.data.email,
        mobile: parsed.data.mobile,
        passwordHash,
        role: "admin",
        status: "active",
      },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).select("_id");

  if (!admin) throw new Error("Could not create the administrator account.");
  console.log(`Administrator account ready for ${parsed.data.email}.`);
}

createAdmin()
  .catch((error: unknown) => {
    console.error("Admin setup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
