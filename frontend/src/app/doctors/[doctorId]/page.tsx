import DoctorProfileClient from "./DoctorProfileClient";

type DoctorsResponse = {
  success: boolean;
  data: Array<{ id: string }>;
};

export async function generateStaticParams(): Promise<Array<{ doctorId: string }>> {
  const configuredApiUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
  const apiUrl = configuredApiUrl || (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "");
  if (!apiUrl) throw new Error("NEXT_PUBLIC_API_BASE_URL must point to the backend when building the static site.");

  const response = await fetch(`${apiUrl}/api/doctors?page=1&limit=100`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not fetch doctors for static routes (HTTP ${response.status}).`);
  const payload = await response.json() as DoctorsResponse;
  if (payload.success !== true || !Array.isArray(payload.data)) {
    throw new Error("The doctors endpoint returned an invalid response while generating static routes.");
  }
  if (payload.data.length === 0) throw new Error("No published doctors were returned while generating static routes.");
  return payload.data.map(({ id }) => ({ doctorId: id }));
}

export default function DoctorProfilePage() {
  return <DoctorProfileClient />;
}
