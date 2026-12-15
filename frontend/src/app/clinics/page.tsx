"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";

type ClinicSummary = {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contactPhone: string;
  doctorCount: number;
};

export default function ClinicsPage() {
  const [clinics, setClinics] = useState<ClinicSummary[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<ClinicSummary[]>("/api/clinics", { signal: controller.signal })
      .then(({ data }) => setClinics(data))
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Could not load clinics.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="grid items-center gap-8 rounded-3xl bg-gradient-to-br from-sky-50 via-white to-blue-50 p-6 ring-1 ring-blue-100 sm:p-10 md:grid-cols-2">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Clinics</h1>
          <p className="mt-3 text-slate-600">Clinic listings synchronized from the clinic records.</p>
        </div>
        <div className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-sky-100">
          <Image
            src="/female-doctor-hospital.jpg"
            alt="Female doctor in a hospital room"
            fill
            priority
            unoptimized
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-top"
          />
        </div>
      </div>
      {error && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading && <p role="status" className="mt-6 text-sm text-slate-600">Loading clinics…</p>}
      {!loading && !error && clinics.length === 0 && (
        <div className="mt-8 grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <p className="font-semibold text-slate-700">No clinic data has been added yet.</p>
        </div>
      )}
      {!loading && clinics.length > 0 && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {clinics.map((clinic) => (
            <ScrollReveal key={clinic.id} className="h-full">
            <article className="h-full break-words rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">{clinic.name}</h2>
              <p className="mt-2 text-sm text-slate-600">{[clinic.address, clinic.city, clinic.state, clinic.pincode].filter(Boolean).join(", ")}</p>
              <p className="mt-4 text-sm font-medium text-slate-700">{clinic.doctorCount} listed {clinic.doctorCount === 1 ? "doctor" : "doctors"}</p>
            </article>
            </ScrollReveal>
          ))}
        </div>
      )}
    </section>
  );
}
