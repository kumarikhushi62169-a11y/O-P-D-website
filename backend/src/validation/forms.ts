import { z } from "zod";
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { HttpError } from "../errors/HttpError";
import {
  addressOptional,
  addressRequired,
  ageOptional,
  dateOnly,
  emailOptional,
  emailRequired,
  loginPassword,
  mobileOptional,
  mobileRequired,
  nameField,
  objectId24,
  passwordField,
  phoneOptional,
  pincodeOptional,
  referenceField,
} from "./fieldRules";

/** Convert a ZodError into a 400 HttpError with a structured fieldErrors map. */
export function zodErrorToHttpError(error: z.ZodError): HttpError {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.map((segment) => String(segment)).join(".") || "_root";
    if (!fieldErrors[path]) fieldErrors[path] = issue.message;
  }
  return new HttpError(400, error.issues[0]?.message ?? "Invalid request data.", fieldErrors);
}

/** Parse `data` with `schema`, throwing a structured HttpError(400) with fieldErrors on failure. */
export function parseSchema<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) throw zodErrorToHttpError(result.error);
  return result.data;
}

export const categoryEnum = z.enum(["General Inquiry", "Support", "Report a Bug", "Feature Request", "Complaint", "Other"]);
export const genderEnum = z.enum(["Female", "Male", "Other"]);
export const appointmentStatusEnum = z.enum(["booked", "cancelled", "completed", "failed"]);
export const tokenStatusEnum = z.enum(["serving", "completed"]);
export const inquiryStatusEnum = z.enum(["new", "in-progress", "resolved"]);
export const doctorListingStatusEnum = z.enum(["published", "pending", "hidden"]);
export const clinicRegistrationStatusEnum = z.enum(["approved", "pending", "rejected"]);
export const appointmentFilterStatusEnum = z.enum(["booked", "cancelled", "completed", "failed", "all"]);

/** Date-of-birth-or-age used by patient registration: accepts age (0-130) or a real date (DD/MM/YYYY or YYYY-MM-DD). */
export const patientDobOrAgeSchema = z
  .union([z.string().trim(), z.undefined()])
  .transform((value, context) => {
    if (!value) return undefined;
    if (/^\d{1,3}$/.test(value)) {
      if (Number(value) <= 130) return value;
      context.addIssue({ code: "custom", message: "Enter an age from 0 to 130 years." });
      return z.NEVER;
    }
    const dayFirst = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    const normalizedDate = dayFirst ? `${dayFirst[3]}-${dayFirst[2]}-${dayFirst[1]}` : value;
    const parsedDate = dateOnly.safeParse(normalizedDate);
    if (parsedDate.success) return parsedDate.data;
    context.addIssue({
      code: "custom",
      message: "Enter date as DD/MM/YYYY or YYYY-MM-DD, or enter age from 0 to 130.",
    });
    return z.NEVER;
  });

export const patientRegistrationSchema = z.object({
  name: nameField("Full name"),
  mobile: mobileRequired,
  email: emailOptional,
  dob: patientDobOrAgeSchema,
  gender: genderEnum,
  password: passwordField,
  privacyConsent: z.literal(true, "Please consent to the processing of your registration information."),
});

export const doctorRegistrationSchema = z.object({
  name: nameField("Full name"),
  mobile: mobileRequired,
  email: emailRequired,
  dob: dateOnly,
  gender: genderEnum,
  password: passwordField,
});

export const adminLoginSchema = z.object({
  email: emailRequired,
  password: loginPassword,
});

export const loginSchema = z.object({
  identity: z.string().trim().min(1, "Enter your mobile number or email.").max(254, "Input is too long."),
  password: loginPassword,
});

export const contactSubmitSchema = z.object({
  name: nameField("Full name"),
  email: emailRequired,
  phone: phoneOptional,
  category: categoryEnum,
  subject: z.string().trim().min(2, "Enter a subject.").max(160, "Subject must be 160 characters or fewer."),
  message: z.string().trim().min(10, "Message must contain at least 10 characters.").max(2000, "Message must be 2000 characters or fewer."),
  // Invisible honeypot; must stay empty. If filled, treat as spam and reject.
  website: z.string().max(200).optional(),
});

export const bookingSchema = z
  .object({
    doctorId: objectId24,
    appointmentDate: dateOnly,
    patientName: nameField("Patient's full name"),
    patientMobile: z.string().trim().min(1, "Enter a phone number.").max(40, "Phone number is too long."),
    patientCountry: z.string().trim().toUpperCase().default("IN"),
    patientCountryCode: z.string().trim().optional(),
    patientAge: ageOptional,
    patientAgeUnit: z.enum(["Days", "Months", "Years"]).optional(),
    patientAddress: addressOptional,
    privacyConsent: z.literal(true, "Please accept the Terms of Use and Privacy Policy."),
  })
  .superRefine((value, context) => {
    const supportedCountries = getCountries() as readonly string[];
    if (!supportedCountries.includes(value.patientCountry)) {
      context.addIssue({ code: "custom", path: ["patientCountry"], message: "Select a valid country." });
      return;
    }

    let phone;
    try {
      phone = parsePhoneNumberFromString(value.patientMobile, value.patientCountry as CountryCode);
    } catch {
      phone = undefined;
    }
    if (!phone?.isValid()) {
      context.addIssue({ code: "custom", path: ["patientMobile"], message: "Enter a valid phone number for the selected country." });
      return;
    }

    const expectedCountryCode = `+${phone.countryCallingCode}`;
    if (value.patientCountryCode && value.patientCountryCode !== expectedCountryCode) {
      context.addIssue({ code: "custom", path: ["patientCountryCode"], message: "The dialing code does not match the phone number." });
    }
  })
  .transform((value) => {
    const phone = parsePhoneNumberFromString(value.patientMobile, value.patientCountry as CountryCode)!;
    return {
      ...value,
      patientMobile: phone.number,
      patientCountry: value.patientCountry,
      patientCountryCode: `+${getCountryCallingCode(value.patientCountry as CountryCode)}`,
    };
  })
  .refine((value) => !value.patientAge || value.patientAgeUnit, "Please select an age unit when age is provided.");

const doctorFields = z.object({
  name: nameField("Doctor name"),
  specialty: z.string().trim().min(2, "Specialty must be at least 2 characters.").max(100, "Specialty must be 100 characters or fewer."),
  qualification: z.string().trim().max(200).optional(),
  yearsExperience: z
    .preprocess((value) => (value === "" || value === null || value === undefined ? undefined : value), z.number().int().min(0).max(80).optional()),
  competencies: z
    .preprocess(
      (value) => (typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : value),
      z.array(z.string().trim().min(1).max(100)).max(25).optional(),
    ),
  clinicId: z.string().regex(/^[a-f\d]{24}$/i, "Select a valid clinic."),
  profileImageUrl: z.union([z.literal(""), z.string().url().startsWith("https://").max(500)]).optional(),
  timings: z.string().trim().min(2, "Timings must be at least 2 characters.").max(100, "Timings must be 100 characters or fewer."),
  workingDays: z
    .preprocess((value) => {
      if (typeof value !== "string") return value;
      const dayNumbers: Record<string, number> = {
        sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tuesday: 2, wed: 3, wednesday: 3,
        thu: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
      };
      return value
        .split(",")
        .map((day) => day.trim().toLowerCase())
        .filter(Boolean)
        .map((day) => (/^\d$/.test(day) ? Number(day) : dayNumbers[day] ?? -1));
    },
    z.array(z.number().int().min(0).max(6)).max(7).refine((days) => new Set(days).size === days.length, "Working days must not repeat.").optional()),
  opdSessions: z
    .preprocess((value) => {
      if (typeof value !== "string") return value;
      if (!value.trim()) return [];
      return value
        .split(",")
        .map((session) => {
          const match = /^\s*((?:[01]\d|2[0-3]):[0-5]\d)\s*-\s*((?:[01]\d|2[0-3]):[0-5]\d)\s*$/.exec(session);
          return match ? { startTime: match[1], endTime: match[2] } : { startTime: session.trim(), endTime: "" };
        });
    },
    z
      .array(
        z
          .object({
            startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
            endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
          })
          .refine((session) => session.startTime < session.endTime, "OPD session end time must be after its start time."),
      )
      .max(4)
      .superRefine((sessions, context) => {
        const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
        for (let index = 0; index < sessions.length; index += 1) {
          for (let nextIndex = index + 1; nextIndex < sessions.length; nextIndex += 1) {
            if (
              minutes(sessions[index].startTime) < minutes(sessions[nextIndex].endTime) &&
              minutes(sessions[nextIndex].startTime) < minutes(sessions[index].endTime)
            ) {
              context.addIssue({ code: "custom", message: "OPD sessions must not overlap." });
            }
          }
        }
      })
      .optional()),
  consultationFee: z.number().int().min(0, "Consultation fee cannot be negative."),
});

export const doctorCreateSchema = doctorFields
  .extend({
    isOpen: z.boolean().default(false),
    verified: z.boolean().default(false),
    listingStatus: doctorListingStatusEnum.default("pending"),
  })
  .refine((value) => value.consultationFee !== undefined, "Consultation fee is required.");

export const doctorUpdateSchema = doctorFields
  .extend({
    clinicId: z.string().regex(/^[a-f\d]{24}$/i, "Select a valid clinic.").or(z.literal("")),
    isOpen: z.boolean().optional(),
    verified: z.boolean().optional(),
    listingStatus: doctorListingStatusEnum.optional(),
  })
  .partial();

const clinicFields = z.object({
  clinicName: nameField("Clinic name", 160),
  address: addressOptional,
  city: z.string().trim().min(2, "City must be at least 2 characters.").max(100, "City must be 100 characters or fewer."),
  state: z.string().trim().max(100).optional(),
  pincode: pincodeOptional,
  contactPhone: phoneOptional,
});

export const clinicCreateSchema = clinicFields.extend({
  registrationStatus: clinicRegistrationStatusEnum.default("approved"),
});

export const clinicUpdateSchema = clinicFields.extend({
  registrationStatus: clinicRegistrationStatusEnum.optional(),
}).partial();

export const inquiryStatusSchema = z.object({ status: inquiryStatusEnum });
export const tokenStatusSchema = z.object({ status: tokenStatusEnum });
export const appointmentStatusSchema = z.object({ status: appointmentStatusEnum });
export const opdStatusSchema = z
  .object({ isOpen: z.boolean().optional(), isPaused: z.boolean().optional() })
  .refine((value) => value.isOpen !== undefined || value.isPaused !== undefined, { message: "Provide isOpen or isPaused." });

export const doctorFiltersSchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    city: z.string().trim().max(100).optional(),
    specialty: z.string().trim().max(100).optional(),
    availability: z.enum(["available"]).optional(),
    minFee: z.coerce.number().min(0).optional(),
    maxFee: z.coerce.number().min(0).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(100),
  })
  .refine((value) => value.minFee === undefined || value.maxFee === undefined || value.minFee <= value.maxFee, {
    message: "Minimum consultation fee cannot exceed the maximum fee.",
  });

export const appointmentListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: appointmentFilterStatusEnum.default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

export const patientListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

export const tokenListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
});

export const inquiryListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(["all", "new", "in-progress", "resolved"]).default("all"),
});
