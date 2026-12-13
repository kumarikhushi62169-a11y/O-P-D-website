import DoctorProfileClient from "./DoctorProfileClient";
import doctorRecords from "@/data/doctors.json";

export function generateStaticParams(): { doctorId: string }[] {
  return doctorRecords.map(({ id }) => ({ doctorId: id }));
}

export const dynamicParams = false;

export default function DoctorProfilePage() {
  return <DoctorProfileClient />;
}
