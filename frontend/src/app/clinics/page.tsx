"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/i18n/LanguageProvider";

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
  const { t } = useLanguage();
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
    <div>
      <section className="w-full overflow-hidden bg-light-blue">
        <div className="mx-auto grid max-w-7xl overflow-hidden md:min-h-[clamp(300px,31vw,400px)] md:grid-cols-[0.88fr_1.12fr]">
          <div className="relative z-10 flex flex-col items-start justify-center px-5 pt-8 pb-5 sm:px-8 sm:pt-10 md:py-10 md:pl-10 lg:pl-16">
            <h1 className="text-[clamp(2rem,4vw,3rem)] leading-[1.02] font-extrabold tracking-[-0.04em] text-navy">{t("Clinics")}</h1>
            <p className="mt-4 max-w-[470px] text-[15px] leading-[1.5] text-slate-700 sm:text-base">
              {t("Clinic listings synchronized from the clinic records.")}
            </p>
          </div>
          <div className="relative min-h-[220px] sm:min-h-[270px] md:min-h-[clamp(300px,31vw,400px)]">
            <Image
              src="/about-clinic.png"
              alt="MKite OPD Care clinic building"
              fill
              priority
              unoptimized
              sizes="(max-width: 768px) 100vw, 56vw"
              className="object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden md:block"
              style={{ background: "linear-gradient(90deg, #EAF4FF 0%, rgba(234,244,255,0.72) 8%, rgba(234,244,255,0.24) 20%, transparent 34%)" }}
            />
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {loading && <p role="status" className="text-sm text-slate-600">{t("Loading clinics…")}</p>}
        {!loading && !error && clinics.length === 0 && (
          <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
            <p className="font-semibold text-slate-700">{t("No clinic data has been added yet.")}</p>
          </div>
        )}
        {!loading && clinics.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {clinics.map((clinic) => (
              <ScrollReveal key={clinic.id} className="h-full">
                <article className="h-full break-words rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <h2 className="text-lg font-bold text-slate-900">{clinic.name}</h2>
                  <p className="mt-2 text-sm text-slate-600">{[clinic.address, clinic.city, clinic.state, clinic.pincode].filter(Boolean).join(", ")}</p>
                  <p className="mt-4 text-sm font-medium text-slate-700">{clinic.doctorCount} {t(clinic.doctorCount === 1 ? "doctor listed" : "doctors listed")}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
