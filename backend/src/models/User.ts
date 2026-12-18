import { model, models, Schema, Types } from "mongoose";

export type UserRole = "patient" | "doctor" | "admin";

export interface UserRecord {
  name: string;
  email?: string;
  mobile?: string;
  passwordHash: string;
  role: UserRole;
  status: "active" | "suspended";
  dateOfBirth?: Date;
  age?: number;
  gender?: "Female" | "Male" | "Other";
  privacyConsentAt?: Date;
}

const userSchema = new Schema<UserRecord>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    mobile: {
      type: String,
      required: function (this: UserRecord) { return this.role !== "admin"; },
      trim: true,
      minlength: 10,
      maxlength: 15,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["patient", "doctor", "admin"], required: true },
    status: { type: String, enum: ["active", "suspended"], default: "active", required: true },
    dateOfBirth: { type: Date },
    age: { type: Number, min: 0, max: 130 },
    gender: { type: String, enum: ["Female", "Male", "Other"] },
    privacyConsentAt: { type: Date },
  },
  { timestamps: true },
);

userSchema.index({ role: 1 }, {
  unique: true,
  partialFilterExpression: { role: "admin" },
  name: "one_admin_role",
});
userSchema.index({ mobile: 1 }, { unique: true });
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });

export const User = models.User ?? model<UserRecord>("User", userSchema);
