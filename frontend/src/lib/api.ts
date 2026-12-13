import { API_BASE_URL } from "./apiConfig";

export { API_BASE_URL } from "./apiConfig";

export type ApiResponse<T> = {
  success: true;
  data: T;
  message?: string;
  pagination?: { page: number; limit: number; total: number };
};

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
    throw new Error(message);
  }

  if (typeof payload !== "object" || payload === null || !("success" in payload) || payload.success !== true || !("data" in payload)) {
    throw new Error("The backend response did not contain the expected data.");
  }

  return payload as ApiResponse<T>;
}
