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

export function requireAuth(request: Request, _response: Response, next: NextFunction): void {
  const token = readToken(request);
  if (!token) {
    next(new HttpError(401, "Please sign in to continue."));
    return;
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (
      typeof decoded !== "object"
      || decoded === null
      || typeof (decoded as JwtPayload).sub !== "string"
      || !["patient", "doctor", "admin"].includes(String((decoded as JwtPayload).role))
    ) {
      throw new HttpError(401, "Your session is invalid. Please sign in again.");
    }

    request.auth = {
      userId: (decoded as JwtPayload).sub as string,
      role: (decoded as JwtPayload).role as UserRole,
    };
    next();
  } catch {
    next(new HttpError(401, "Your session is invalid or has expired. Please sign in again."));
  }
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
