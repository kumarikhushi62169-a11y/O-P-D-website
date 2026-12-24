import { z } from "zod";

/** Strip every non-digit from a mobile string. */
export function normalizeMobile(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Normalize an Indian mobile to 10 digits:
 * - strips spaces, dashes, parentheses, "+".
 * - drops a leading trunk "0" (11 digits starting 0).
 * - drops a leading country code "91" (12 digits starting 91).
 * Result must start 6-9 and be exactly 10 digits.
 */
export function normalizeIndianMobile(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

const MOBILE_10 = /^[6-9]\d{9}$/;
const MOBILE_MESSAGE = "Please enter a valid 10-digit mobile number. Letters and special characters are not allowed.";

/** Name: letters (unicode) + spaces + apostrophe/hyphen, trimmed and inner spaces collapsed, 2-120, no digits/symbols, not spaces-only. */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export const nameField = (label = "Name", max = 120) =>
  z
    .string()
    .transform((value) => normalizeName(value))
    .pipe(
      z
        .string()
        .min(2, `${label} must be at least 2 characters.`)
        .max(max, `${label} must be ${max} characters or fewer.`)
        .regex(/^[\p{L}\s'’-]+$/u, `${label} can only contain letters and spaces (no numbers or special characters).`),
    );

/** Required Indian mobile (10 digits, 6-9 start) after normalization. */
export const mobileRequired = z
  .string()
  .transform((value) => normalizeIndianMobile(value))
  .pipe(z.string().regex(MOBILE_10, MOBILE_MESSAGE));

/** Optional Indian mobile: empty/undefined -> undefined, otherwise must be valid 10 digits. */
export const mobileOptional = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value === "" ? undefined : normalizeIndianMobile(value)))
  .refine((value) => value === undefined || MOBILE_10.test(value), MOBILE_MESSAGE);

export const emailRequired = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.")
  .max(254, "Email must be 254 characters or fewer.");

export const emailOptional = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid email address.")
  .max(254)
  .optional();

/** Integer age 0-130 (accepts number or numeric string); rejects booleans, decimals, letters, negatives. */
const ageInner = z.union([
  z.number().int().min(0).max(130),
  z.string().regex(/^\d{1,3}$/).transform(Number).refine((value) => value >= 0 && value <= 130, "Only valid numeric values are allowed (0-130)."),
]);

export const ageOptional = z
  .preprocess((value) => (value === "" || value === null || value === undefined ? undefined : value), ageInner.optional());

/** Real calendar date in YYYY-MM-DD. */
export const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD).")
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
    },
    "Enter a valid calendar date.",
  );

/** Address: letters/numbers/space and . , # / - ; optional (empty -> undefined), max 300. */
export const addressOptional = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .pipe(
    z
      .string()
      .max(300, "Address must be 300 characters or fewer.")
      .optional()
      .superRefine((value, context) => {
        if (value === undefined || value === "") return;
        if (!/^[\p{L}\p{N}\s.,#/-]+$/u.test(value)) context.addIssue({ code: "custom", message: "Address contains invalid characters." });
        if (!/\S/.test(value)) context.addIssue({ code: "custom", message: "Address cannot contain only spaces." });
      }),
  );

/** Required address (5-300) with the same character rules. */
export const addressRequired = z
  .string()
  .trim()
  .min(5, "Address must be at least 5 characters.")
  .max(300, "Address must be 300 characters or fewer.")
  .regex(/^[\p{L}\p{N}\s.,#/-]+$/u, "Address contains invalid characters.");

export const passwordField = z
  .string()
  .min(8, "Password must contain at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.");

export const loginPassword = z.string().min(1, "Enter your password.").max(72, "Password must be 72 characters or fewer.");

export const referenceField = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .pipe(z.string().regex(/^BK-[A-F0-9]{20}$/, "Enter a valid booking reference."));

export const objectId24 = z.string().regex(/^[a-f\d]{24}$/i, "Invalid record ID.");

/** Pincode: optional; empty -> undefined, otherwise exactly 6 digits. */
export const pincodeOptional = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .pipe(z.string().regex(/^\d{6}$/, "Pincode must be 6 digits.").optional());

/** Phone (clinic contact): optional; empty -> undefined, otherwise valid 10-digit Indian mobile. */
export const phoneOptional = mobileOptional;

export const nameOnlyWordRegex = /^[\p{L}\s'’-]+$/u;
