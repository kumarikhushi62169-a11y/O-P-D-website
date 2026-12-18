const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");

// Development mein localhost, production mein Render URL
export const API_BASE_URL = configuredApiUrl
  || (process.env.NODE_ENV === "development"
    ? "http://localhost:4100"
    : "https://o-p-d-website-1.onrender.com");

// Debug info
if (process.env.NODE_ENV === "development") {
  console.log("API Configuration:");
  console.log("- NODE_ENV:", process.env.NODE_ENV);
  console.log("- NEXT_PUBLIC_API_BASE_URL:", configuredApiUrl || "Not set");
  console.log("- Final API_BASE_URL:", API_BASE_URL);
}
