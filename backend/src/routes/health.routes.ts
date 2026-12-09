import { Router } from "express";
import mongoose from "mongoose";

export const healthRoutes = Router();

healthRoutes.get("/", (_request, response) => {
  response.json({
    success: true,
    service: "OPD Care API",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});
