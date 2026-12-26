export { API_BASE_URL } from "./apiConfig";

export type ApiResponse<T> = {
  success: true;
  data: T;
  message?: string;
  pagination?: { page: number; limit: number; total: number };
};

export class ApiRequestError extends Error {
  constructor(message: string, public readonly fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<ApiResponse<T>> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const queryIndex = path.indexOf("?");
  const pathname = queryIndex === -1 ? path : path.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : path.slice(queryIndex);
  const proxyPath = `${pathname.replace(/\/+$/, "")}/${query}`;

  const response = await fetch(proxyPath, {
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
    const fieldErrors = typeof payload === "object" && payload !== null && "fieldErrors" in payload
      && typeof payload.fieldErrors === "object" && payload.fieldErrors !== null
      ? Object.fromEntries(Object.entries(payload.fieldErrors).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
      : {};
    throw new ApiRequestError(message, fieldErrors);
  }

  if (typeof payload !== "object" || payload === null || !("success" in payload) || payload.success !== true || !("data" in payload)) {
    throw new Error("The backend response did not contain the expected data.");
  }

  return payload as ApiResponse<T>;
}
