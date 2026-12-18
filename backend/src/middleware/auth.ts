import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { HttpError } from "../errors/HttpError";
import { User, UserRole } from "../models/User";

export interface AuthClaims {
  userId: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthClaims;
    }
  }
}

function readToken(request: Request): string | undefined {
  const cookie = request.headers.cookie?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith("mkite_token="))?.slice("mkite_token=".length);
  if (cookie) return cookie;

  const authorization = request.headers.authorization;
  return authorization?.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : undefined;
}

export async function requireAuth(request: Request, _response: Response, next: NextFunction): Promise<void> {
  const token = readToken(request);
  if (!token) {
    next(new HttpError(401, "Please sign in to continue."));
    return;
  }

  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    next(new HttpError(401, "Your session is invalid or has expired. Please sign in again."));
    return;
  }

  if (
    typeof decoded !== "object"
    || decoded === null
    || typeof decoded.sub !== "string"
    || !["patient", "doctor", "admin"].includes(String(decoded.role))
  ) {
    next(new HttpError(401, "Your session is invalid. Please sign in again."));
    return;
  }

  const userId = decoded.sub;
  const tokenRole = decoded.role as UserRole;
  const user = await User.findById(userId).select("role status").lean();
  if (!user || user.status !== "active") {
    next(new HttpError(401, "Your account is unavailable."));
    return;
  }
  if (user.role !== tokenRole) {
    next(new HttpError(401, "Your session is invalid. Please sign in again."));
    return;
  }

  request.auth = { userId, role: user.role };
  next();
}

export function requireRole(...roles: UserRole[]) {
  return async (request: Request, _response: Response, next: NextFunction): Promise<void> => {
    if (!request.auth) {
      next(new HttpError(401, "Please sign in to continue."));
      return;
    }
    if (!roles.includes(request.auth.role)) {
      next(new HttpError(403, "You do not have permission to perform this action."));
      return;
    }

    if (request.auth.role === "admin") {
      const user = await User.findById(request.auth.userId).select("role status").lean();
      if (!user || user.role !== "admin" || user.status !== "active") {
        next(new HttpError(403, "Your administrator account is unavailable."));
        return;
      }
    }

    next();
  };
}
