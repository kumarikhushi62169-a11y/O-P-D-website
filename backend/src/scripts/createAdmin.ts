import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDatabase } from "../config/database";
import { User } from "../models/User";

const adminSetupSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72),
});

async function createAdmin(): Promise<void> {
  const parsed = adminSetupSchema.safeParse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    throw new Error("Set a valid ADMIN_EMAIL and ADMIN_PASSWORD (8-72 characters) in the backend environment before running this command.");
  }

  await connectDatabase();

  const existingAdmin = await User.findOne({ role: "admin" }).select("email").lean();
  if (existingAdmin) {
    if (existingAdmin.email?.toLowerCase() !== parsed.data.email) {
      throw new Error("An administrator already exists; refusing to create a second administrator.");
    }
    console.log("Administrator already exists; leaving its account unchanged.");
    return;
  }

  if (await User.exists({ email: parsed.data.email })) {
    throw new Error("That email already belongs to a non-admin account. Choose a separate admin email.");
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  try {
    await User.create({
      name: "MKite Administrator",
      email: parsed.data.email,
      passwordHash,
      role: "admin",
      status: "active",
    });
    console.log("Initial administrator account created.");
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      const concurrentAdmin = await User.findOne({ role: "admin" }).select("email").lean();
      if (concurrentAdmin?.email?.toLowerCase() === parsed.data.email) {
        console.log("Administrator already exists; leaving its account unchanged.");
        return;
      }
      throw new Error("An administrator or user with the configured email already exists; no account was changed.");
    }
    throw error;
  }
}

createAdmin()
  .catch((error: unknown) => {
    console.error("Admin setup failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
