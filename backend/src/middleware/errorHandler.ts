import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { HttpError } from "../errors/HttpError";

export function errorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    response.status(error.statusCode).json({ success: false, message: error.message, ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}) });
    return;
  }

  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
      const path = issue.path.map((segment) => String(segment)).join(".") || "_root";
      if (!fieldErrors[path]) fieldErrors[path] = issue.message;
    }
    response.status(400).json({
      success: false,
      message: error.issues[0]?.message ?? "Invalid request.",
      fieldErrors,
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    response.status(400).json({ success: false, message: "Invalid request data." });
    return;
  }

  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    response.status(409).json({ success: false, message: "A record with these details already exists." });
    return;
  }

  console.error("Unhandled API error:", error);
  response.status(500).json({ success: false, message: "An unexpected server error occurred." });
}
