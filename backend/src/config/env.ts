import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4100),
  MONGODB_URI: z.string().trim().min(1).optional(),
  MONGODB_DB_NAME: z.string().trim().min(1).default("opd_care_db"),
  JWT_SECRET: z.string().min(32).refine((value) => !/^(replace|change-me|development-only)/i.test(value)),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(604800),
  CORS_ORIGIN: z.string().trim().min(1).optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const invalidVariables = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Invalid server environment configuration: ${invalidVariables}`);
}

const values = parsed.data;
const mongoUri = values.MONGODB_URI ?? (values.NODE_ENV === "development" ? "mongodb://127.0.0.1:27017/opd_care_db" : undefined);
const corsOrigins = values.CORS_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean)
  ?? (values.NODE_ENV === "development" ? ["http://localhost:3000"] : []);

if (!mongoUri) throw new Error("MONGODB_URI must be configured outside development.");
if (corsOrigins.length === 0) throw new Error("CORS_ORIGIN must be configured outside development.");

export const env = {
  port: values.PORT,
  mongoUri,
  mongoDbName: values.MONGODB_DB_NAME,
  jwtSecret: values.JWT_SECRET,
  jwtExpiresInSeconds: values.JWT_EXPIRES_IN_SECONDS,
  corsOrigins,
  nodeEnv: values.NODE_ENV,
};
