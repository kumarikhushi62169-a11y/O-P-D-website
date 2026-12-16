import mongoose from "mongoose";
import { env } from "./env";
import { Appointment } from "../models/Appointment";
import { Clinic } from "../models/Clinic";
import { ContactInquiry } from "../models/ContactInquiry";
import { Doctor } from "../models/Doctor";
import { Token } from "../models/Token";
import { TokenSequence } from "../models/TokenSequence";
import { User } from "../models/User";

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.mongoUri, { dbName: env.mongoDbName, serverSelectionTimeoutMS: 10000 });
  await Promise.all([
    User.init(),
    Clinic.init(),
    ContactInquiry.init(),
    Doctor.init(),
    Appointment.init(),
    Token.init(),
    TokenSequence.init(),
  ]);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
