import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { appointmentRoutes } from "./routes/appointments.routes";
import { adminRoutes } from "./routes/admin.routes";
import { authRoutes } from "./routes/auth.routes";
import { clinicRoutes } from "./routes/clinics.routes";
import { contactRoutes } from "./routes/contact.routes";
import { doctorRoutes } from "./routes/doctors.routes";
import { healthRoutes } from "./routes/health.routes";
import { tokenRoutes } from "./routes/tokens.routes";

export const app = express();

// Render places one trusted proxy in front of the Node service. Trust its
// forwarded client address so IP-based rate limits apply per visitor.
app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || env.corsOrigins.includes(origin));
  },
  credentials: true,
}));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/clinics", clinicRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/tokens", tokenRoutes);

app.use((_request, response) => {
  response.status(404).json({ success: false, message: "API endpoint not found." });
});

app.use(errorHandler);
