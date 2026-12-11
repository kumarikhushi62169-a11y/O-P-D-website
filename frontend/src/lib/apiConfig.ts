const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredApiUrl
  || (process.env.NODE_ENV === "development" ? "http://localhost:4100" : "");
