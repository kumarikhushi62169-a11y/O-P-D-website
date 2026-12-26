export function normalizePatientName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function normalizeMobile(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Stable identity key for a patient.
 * Deliberately NOT mobile alone and NOT name alone: it is the normalized
 * full name combined with the normalized mobile, so different people sharing
 * a phone stay separate while repeat bookings by the same person link together.
 * The stable unique identifier is the Patient document _id (patientId).
 */
export function buildIdentityKey(name: string, mobile: string, countryCode?: string): string {
  let normalizedMobile = normalizeMobile(mobile);
  // Match legacy Indian patient records stored as a 10-digit national number.
  if (countryCode === "+91" && normalizedMobile.length === 12 && normalizedMobile.startsWith("91")) {
    normalizedMobile = normalizedMobile.slice(2);
  }
  return `${normalizePatientName(name)}|${normalizedMobile}`;
}
