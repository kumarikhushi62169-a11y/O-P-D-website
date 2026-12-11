export type ApiResponse<T> = {
  success: true;
  data: T;
  message?: string;
  pagination?: { page: number; limit: number; total: number };
};

const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");

export const API_BASE_URL = configuredApiUrl
  || (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "");

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  if (!API_BASE_URL) {
    throw new Error("The backend API URL is not configured. Set NEXT_PUBLIC_API_BASE_URL.");
  }

  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  const responseText = await response.text();
  let payload: unknown;

  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error("The backend returned an invalid response.");
    }
  }

  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "message" in payload && typeof payload.message === "string"
      ? payload.message
      : `The request failed with status ${response.status}.`;
    throw new Error(message);
  }

  if (typeof payload !== "object" || payload === null || !("success" in payload) || payload.success !== true || !("data" in payload)) {
    throw new Error("The backend response did not contain the expected data.");
  }

  return payload as ApiResponse<T>;
}
