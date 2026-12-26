"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarDays, CircleCheck, Clock3, MapPin, Sparkles, Stethoscope, TicketCheck, UsersRound, X } from "lucide-react";
import { io } from "socket.io-client";
import { API_BASE_URL, apiRequest, ApiRequestError } from "@/lib/api";
import doctorRecords from "@/data/doctors.json";
import { InternationalPhoneField } from "@/components/InternationalPhoneField";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/i18n/LanguageProvider";
import { getOpdScheduleStatus } from "@/lib/opdSchedule";

type DoctorProfileData = {
  id: string;
  name: string;
  specialty: string;
  qualification?: string | null;
  yearsExperience?: number | null;
  competencies?: string[];
  profileImageUrl: string | null;
  clinicId?: string | null;
  clinic: string;
  clinicAddress: string;
  city: string;
  timings: string;
  workingDays?: number[] | null;
  opdSessions?: { startTime: string; endTime: string }[] | null;
  fee: number | null;
  open: boolean;
  opdStatus?: "open" | "closed" | "paused" | "unavailable";
  verified: boolean;
  queue: {
    appointmentDate: string;
    status: "serving" | "waiting" | "no-patients";
    servingToken: string | null;
    servingTokenNumber: number | null;
    waitingCount: number;
    waitingTokenNumbers: number[];
  };
};

type BookingResult = {
  bookingReference: string;
  tokenLabel: string;
  queuePosition: number;
  estimatedWaitMinutes: number;
};

type TokenDetails = {
  doctorId: string;
  bookingReference: string;
  tokenLabel: string;
  status: string;
  queuePosition: number;
  estimatedWaitMinutes: number;
  doctorName: string;
  clinicName: string;
};

function currentIndiaDate(): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function emptyQueue(): DoctorProfileData["queue"] {
  return { appointmentDate: currentIndiaDate(), status: "no-patients", servingToken: null, servingTokenNumber: null, waitingCount: 0, waitingTokenNumbers: [] };
}

function DoctorProfileContent({ doctorId }: { doctorId: string }) {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialRecord = doctorRecords.find((record) => record.id === doctorId);
  const [doctor, setDoctor] = useState<DoctorProfileData | null>(() => initialRecord ? { ...initialRecord, queue: emptyQueue() } : null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [failedProfileImageUrl, setFailedProfileImageUrl] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(searchParams.get("open") === "book");
  const [bookingError, setBookingError] = useState("");
  const [bookingPhoneError, setBookingPhoneError] = useState("");
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [trackingToken, setTrackingToken] = useState<TokenDetails | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const loadDoctor = useCallback(() => apiRequest<DoctorProfileData>(`/api/doctors/${encodeURIComponent(doctorId)}`), [doctorId]);

  const refreshDoctor = useCallback(async (): Promise<void> => {
    try {
      const { data } = await loadDoctor();
      setDoctor(data);
      setLastUpdated(new Date());
    } catch {
      // The local profile remains available when the live queue API is offline.
    }
  }, [loadDoctor]);

  useEffect(() => {
    let active = true;
    const updateDoctor = () => {
      loadDoctor()
        .then(({ data }) => {
          if (!active) return;
          setDoctor(data);
          setLastUpdated(new Date());
        })
        .catch(() => undefined);
    };
    updateDoctor();
    const intervalId = window.setInterval(updateDoctor, 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [doctorId, loadDoctor]);

  useEffect(() => {
    if (!doctor?.clinicId) return;
    const socket = io(API_BASE_URL, { withCredentials: true });
    let refreshTimer: number | undefined;
    socket.on("connect", () => socket.emit("doctor:join", { doctorId, clinicId: doctor.clinicId }));
    socket.on("doctor:queue:update", (update: { doctorId: string; clinicId: string; appointmentDate: string }) => {
      if (update.doctorId !== doctorId
        || update.clinicId !== doctor.clinicId
        || update.appointmentDate !== currentIndiaDate()) return;

      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => void refreshDoctor(), 100);
    });
    return () => {
      window.clearTimeout(refreshTimer);
      socket.disconnect();
    };
  }, [doctor?.clinicId, doctorId, refreshDoctor]);

  async function submitBooking(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!doctor) return;

    setBookingError("");
    setBookingPhoneError("");
    setBookingResult(null);
    const formData = new FormData(event.currentTarget);
    const ageValue = String(formData.get("age") ?? "").trim();
    setBookingSubmitting(true);

    try {
      const { data } = await apiRequest<BookingResult>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctorId: doctor.id,
          appointmentDate: formData.get("date"),
          patientName: formData.get("patientName"),
          patientMobile: formData.get("patientMobile"),
          patientCountry: formData.get("patientCountry"),
          patientCountryCode: formData.get("patientCountryCode"),
          patientAge: ageValue || undefined,
          patientAgeUnit: formData.get("ageUnit"),
          patientAddress: formData.get("address"),
          privacyConsent: formData.get("privacyConsent") === "true",
        }),
      });
      setBookingResult(data);
      void refreshDoctor();
    } catch (error) {
      const phoneFieldError = error instanceof ApiRequestError
        ? error.fieldErrors.patientMobile ?? error.fieldErrors.patientCountryCode ?? error.fieldErrors.patientCountry
        : undefined;
      if (phoneFieldError) {
        setBookingPhoneError(t(phoneFieldError));
        setBookingError("");
      } else {
        setBookingError(error instanceof Error ? t(error.message) : t("Could not create the booking."));
      }
    } finally {
      setBookingSubmitting(false);
    }
  }

  async function submitTracking(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const reference = String(formData.get("reference") ?? "").trim().toUpperCase();
    setTrackingError("");
    setTrackingToken(null);
    setTrackingLoading(true);

    try {
      const { data } = await apiRequest<TokenDetails>(`/api/tokens/${encodeURIComponent(reference)}`);
      if (data.doctorId !== doctorId) {
        setTrackingError(t("That booking reference belongs to a different doctor's queue."));
        return;
      }
      setTrackingToken(data);
    } catch (error) {
      setTrackingError(error instanceof Error ? t(error.message) : t("Could not find that token."));
    } finally {
      setTrackingLoading(false);
    }
  }

  const now = new Date();
  const todayValue = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const tomorrowValue = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now.getTime() + 24 * 60 * 60 * 1000));
  const opdStatus = doctor ? doctor.opdStatus ?? getOpdScheduleStatus(doctor) : "unavailable";
  const servingTokenNumber = doctor?.queue.servingTokenNumber ?? null;
  const isCurrentlyServing = servingTokenNumber !== null;
  const nextWaitingTokenNumber = !isCurrentlyServing ? doctor?.queue.waitingTokenNumbers[0] ?? null : null;
  const queueTokenNumbers = doctor
    ? [...(servingTokenNumber === null ? [] : [servingTokenNumber]), ...doctor.queue.waitingTokenNumbers]
    : [];
  const opdStatusLabel = isCurrentlyServing ? t("Working") : opdStatus === "open" ? t("LIVE / OPEN") : opdStatus === "closed" ? t("Closed") : opdStatus === "paused" ? t("Paused") : t("Schedule Unavailable");
  const opdStatusStyle = isCurrentlyServing
    ? "border-blue-200 bg-blue-50 text-blue-700"
    : opdStatus === "open"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : opdStatus === "closed"
        ? "border-slate-300 bg-white text-slate-950"
        : opdStatus === "paused"
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-slate-200 bg-slate-100 text-slate-600";
  const queueDateLabel = doctor
    ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" })
      .format(new Date(`${doctor.queue.appointmentDate}T12:00:00Z`))
    : "";
  const lastUpdatedLabel = lastUpdated
    ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(lastUpdated)
    : "—";
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const opdTimings = doctor?.workingDays?.length && doctor.opdSessions?.length && opdStatus !== "unavailable"
    ? `${doctor.workingDays.map((day) => t(weekdays[day])).join(", ")} · ${doctor.opdSessions.map((session) => `${session.startTime}-${session.endTime}`).join(", ")}`
    : doctor?.timings || t("Not listed");

  return (
    <main className="min-h-[calc(100vh-70px)] bg-[linear-gradient(180deg,#f2f7ff_0%,#f8fafc_360px)] px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/doctors" className="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/90 px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-blue-200 hover:text-blue-700">
          <ArrowLeft className="h-4 w-4" /> {t("Back to doctors")}
        </Link>
        {!doctor && <p role="alert" className="mt-8 text-slate-600">{t("Doctor profile not found.")}</p>}
        {doctor && (
          <>
            <section className="mt-7 grid items-stretch gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-7">
              <ScrollReveal className="h-full">
              <article className="h-full rounded-[1.75rem] border border-blue-100/80 bg-white p-5 shadow-[0_16px_45px_rgba(28,72,130,0.08)] sm:p-7">
                <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                  <div className="relative h-24 w-24 shrink-0 rounded-full bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-500 p-[3px] shadow-lg shadow-blue-900/10">
                    <div className="grid h-full w-full place-items-center overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-800">
                      {doctor.profileImageUrl && failedProfileImageUrl !== doctor.profileImageUrl ? (
                        <Image
                          src={doctor.profileImageUrl}
                          alt={doctor.name}
                          width={96}
                          height={96}
                          unoptimized
                          loading="eager"
                          onError={() => setFailedProfileImageUrl(doctor.profileImageUrl)}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <span aria-label={doctor.name} className="text-2xl font-extrabold tracking-wide">{doctor.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
                      )}
                    </div>
                    {doctor.verified && (
                      <span className="absolute -bottom-1 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-700 shadow-sm">
                        <CircleCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> {t("Verified")}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">{t("Doctor profile")}</p>
                    <h1 className="mt-1 break-words text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">{doctor.name}</h1>
                    <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3.5 py-1.5 text-sm font-semibold text-blue-800"><Stethoscope className="h-4 w-4" />{doctor.specialty}</p>
                    {doctor.qualification && <p className="mt-3 text-sm font-medium text-slate-600">{t("Qualification")}: {doctor.qualification}</p>}
                    {doctor.yearsExperience !== null && doctor.yearsExperience !== undefined && (
                      <p className="mt-1 text-sm text-slate-600">{t("{years} years of experience", { years: doctor.yearsExperience })}</p>
                    )}
                  </div>
                </div>
                <div className="mt-7 grid gap-3 border-t border-slate-100 pt-6 sm:grid-cols-2">
                  <p className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm leading-5 text-slate-600"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" /><span><strong className="mb-1 block text-xs uppercase tracking-wide text-slate-500">{t("Clinic")}</strong><strong className="block text-slate-900">{doctor.clinic || t("Not listed")}</strong>{doctor.clinicAddress || doctor.city}</span></p>
                  <p className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm leading-5 text-slate-600"><Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" /><span><strong className="mb-1 block text-xs uppercase tracking-wide text-slate-500">{t("OPD Timings")}</strong><strong className="block text-slate-900">{opdTimings}</strong></span></p>
                </div>
                <div className="mt-3 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <Stethoscope className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                  <div><h2 className="text-xs font-bold uppercase tracking-wide text-indigo-700">{t("Specialization")}</h2><p className="mt-1 font-semibold text-slate-900">{doctor.specialty || t("Not listed")}</p></div>
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-2xl border border-teal-100 bg-teal-50/60 p-4">
                  <TicketCheck className="h-5 w-5 shrink-0 text-teal-700" />
                  <div><p className="text-xs font-bold uppercase tracking-wide text-teal-700">{t("Consultation Fee")}</p><p className="mt-1 font-bold text-slate-950">{doctor.fee === null ? t("Consultation fee not listed") : t("₹{fee} Consultation Fee", { fee: doctor.fee })}</p></div>
                </div>
                <button type="button" onClick={() => { setBookingOpen(true); setBookingResult(null); setBookingError(""); setBookingPhoneError(""); }} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-600 px-5 font-bold text-white shadow-lg shadow-blue-700/20 transition hover:-translate-y-0.5 hover:from-blue-800 hover:to-blue-700">
                  <TicketCheck className="h-5 w-5" />{t("Get Token")}
                </button>
              </article>
              </ScrollReveal>

              <ScrollReveal className="h-full">
              <section className="h-full rounded-[1.75rem] border border-blue-100 bg-white p-5 shadow-[0_16px_45px_rgba(28,72,130,0.08)] sm:p-7" aria-live="polite">
                <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{t("OPD Status")}</p>
                    <h2 className="mt-1 text-lg font-bold text-slate-950 sm:text-xl">{doctor.name}</h2>
                  </div>
                  <span className={`inline-flex w-fit items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold ${opdStatusStyle}`}>
                    <span className="h-2 w-2 rounded-full bg-current" />{opdStatusLabel}
                  </span>
                </div>

                <div className="overflow-hidden rounded-2xl border border-blue-100 bg-[linear-gradient(125deg,#eff6ff_0%,#f8faff_58%,#f3f0ff_100%)] p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 sm:w-52 sm:shrink-0">
                      <div className="flex items-center gap-3">
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{isCurrentlyServing ? t("Currently Serving") : nextWaitingTokenNumber !== null ? t("Next in queue") : t("Currently Serving")}</p>
                        {queueTokenNumbers.length > 0 && <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-bold text-slate-600">{queueTokenNumbers.length}</span>}
                      </div>
                      {isCurrentlyServing ? (
                        <p className="mt-3 text-sm font-medium text-slate-600">{t("Now serving")} A-{String(servingTokenNumber).padStart(3, "0")}</p>
                      ) : nextWaitingTokenNumber !== null ? (
                        <p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">{t("A patient is waiting for their turn.")}</p>
                      ) : (
                        <p className="mt-3 max-w-xs text-sm leading-6 text-slate-600">
                          {opdStatus === "open" ? t("No patient currently serving") : opdStatus === "closed" ? t("OPD is currently closed.") : opdStatus === "paused" ? t("OPD is currently paused.") : t("Schedule Unavailable")}
                        </p>
                      )}
                    </div>
                    <div className="queue-token-scroll flex w-full min-w-0 flex-1 items-start gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:w-auto" role="region" aria-label={t("Next in queue")} tabIndex={0}>
                      {queueTokenNumbers.length > 0 ? queueTokenNumbers.map((tokenNumber, index) => {
                        const isServingToken = isCurrentlyServing && index === 0;
                        const isNextToken = !isCurrentlyServing && index === 0;
                        const isHighlighted = isServingToken || isNextToken;
                        const tokenStatus = isServingToken ? t("Now serving") : isNextToken ? t("Next") : t("Waiting");
                        return (
                          <div key={`${tokenNumber}-${tokenStatus}`} className="flex shrink-0 flex-col items-center gap-1.5">
                            <span
                              aria-label={`A-${String(tokenNumber).padStart(3, "0")} ${tokenStatus}`}
                              style={{ animationDelay: `${Math.min(index, 6) * 100}ms` }}
                              className={`grid h-14 w-14 place-items-center rounded-full border text-[11px] font-extrabold shadow-sm ${isHighlighted ? "token-current-arrival border-blue-300 bg-blue-600 text-white shadow-blue-600/20" : "token-queue-arrival border-blue-100 bg-white/80 text-blue-800"}`}
                            >
                              A-{String(tokenNumber).padStart(3, "0")}
                            </span>
                            <span className={`text-[10px] font-bold uppercase tracking-wide ${isHighlighted ? "text-blue-700" : "text-slate-400"}`}>{tokenStatus}</span>
                          </div>
                        );
                      }) : (
                        <div className="grid h-16 w-16 shrink-0 place-content-center justify-items-center rounded-full border border-dashed border-slate-200 bg-white/75" aria-label={t("No patients yet. Example token A-001.")}>
                          <span className="text-[11px] font-extrabold tracking-tight text-blue-600">A-001</span>
                          <span className="text-[8px] font-bold uppercase tracking-wider text-blue-300">{t("No token")}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
                    <div className="flex items-center gap-2 text-emerald-700"><UsersRound className="h-4 w-4" /><dt className="text-xs font-bold uppercase tracking-wide">{t("Waiting Patients")}</dt></div>
                    <dd className="mt-2 text-2xl font-extrabold text-slate-950">{doctor.queue.waitingCount}</dd>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center gap-2 text-slate-600"><CalendarDays className="h-4 w-4" /><dt className="text-xs font-bold uppercase tracking-wide">{t("Queue Date")}</dt></div>
                    <dd className="mt-2 text-sm font-bold text-slate-950">{queueDateLabel}</dd>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-500"><strong className="font-semibold text-slate-700">{t("Last updated")}:</strong> {lastUpdatedLabel}</p>
                  <p className="text-xs text-slate-400">{t("Queue status refreshes automatically every 15 seconds.")}</p>
                </div>

                <button type="button" onClick={() => { setTrackOpen((open) => !open); setTrackingError(""); setTrackingToken(null); }} className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 font-bold text-blue-800 transition hover:bg-blue-100 sm:w-auto sm:px-5">
                  <TicketCheck className="h-4 w-4" /> {t("Track My Token")}
                </button>
                {trackOpen && (
                  <form onSubmit={submitTracking} className="mt-4 grid gap-3">
                    <label className="text-sm font-semibold text-slate-700">{t("Booking reference")}
                      <input name="reference" required autoComplete="off" placeholder="BK-..." className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 uppercase" />
                    </label>
                    {trackingError && <p role="alert" className="text-sm text-red-700">{trackingError}</p>}
                    <button type="submit" disabled={trackingLoading} className="h-10 rounded-lg bg-slate-900 text-sm font-semibold text-white disabled:opacity-60">
                      {trackingLoading ? t("Checking…") : t("Search Token")}
                    </button>
                    {trackingToken && (
                      <div role="status" className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-slate-700">
                        <strong className="text-blue-800">{trackingToken.tokenLabel}</strong> · {trackingToken.status} · Queue position {trackingToken.queuePosition || "—"}
                      </div>
                    )}
                  </form>
                )}
                <p className="mt-4 text-xs text-slate-400">{t("Queue status refreshes automatically every 15 seconds.")}</p>
              </section>
              </ScrollReveal>
            </section>
            {doctor.competencies && doctor.competencies.length > 0 && (
              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                <h2 className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{t("COMPETENCIES")}</h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {doctor.competencies.map((competency) => (
                    <li key={competency} className="flex items-start gap-3 text-sm leading-6 text-slate-700">
                      <Sparkles className="mt-1 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
                      <span>{competency}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {bookingOpen && (
              <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4" role="presentation" onClick={() => { setBookingOpen(false); router.replace(`/doctors/${doctor.id}`, { scroll: false }); }}>
                <div role="dialog" aria-modal="true" aria-labelledby="booking-title" className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8" onClick={(event) => event.stopPropagation()}>
                  <button type="button" aria-label={t("Close booking form")} onClick={() => { setBookingOpen(false); router.replace(`/doctors/${doctor.id}`, { scroll: false }); }} className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
                  <h2 id="booking-title" className="pr-10 text-2xl font-bold text-slate-900">{t("Book Online Token")}</h2>
                  <p className="mt-1 pr-10 text-sm text-slate-600">Dr. {doctor.name} · {doctor.specialty}</p>
                  <form className="mt-6 grid gap-5" onSubmit={submitBooking}>
                    <label className="grid gap-2 text-sm font-medium text-slate-700">
                      {t("Date *")}
                      <input type="date" name="date" required min={todayValue} max={tomorrowValue} defaultValue={todayValue} className="h-12 w-full rounded-lg border border-slate-200 px-3" />
                      <span className="text-xs font-normal text-slate-500">{t("Available: Today to tomorrow")}</span>
                    </label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="grid gap-2 text-sm font-medium text-slate-700">
                        {t("Full Name *")}
                        <input name="patientName" required autoComplete="name" placeholder={t("Enter patient's full name")} className="h-12 w-full rounded-lg border border-slate-200 px-3 font-normal" />
                      </label>
                      <InternationalPhoneField
                        id="profile-booking-phone"
                        label={t("WhatsApp Phone Number *")}
                        serverError={bookingPhoneError ? t(bookingPhoneError) : ""}
                        onValueChange={() => setBookingPhoneError("")}
                      />
                    </div>
                    <fieldset className="grid gap-2">
                      <legend className="text-sm font-medium text-slate-700">{t("Age (optional)")}</legend>
                      <div className="grid grid-cols-2 gap-3">
                        <input name="age" type="number" min="0" placeholder={t("Age")} className="h-12 w-full rounded-lg border border-slate-200 px-3" />
                        <select name="ageUnit" aria-label={t("Age unit")} defaultValue="Years" className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3">
                          <option>{t("Days")}</option><option>{t("Months")}</option><option>{t("Years")}</option>
                        </select>
                      </div>
                    </fieldset>
                    <label className="grid gap-2 text-sm font-medium text-slate-700">
                      {t("Address (optional)")}
                      <input name="address" autoComplete="street-address" placeholder={t("Enter address")} className="h-12 w-full rounded-lg border border-slate-200 px-3 font-normal" />
                    </label>
                    <label className="flex items-start gap-3 text-sm text-slate-600">
                      <input type="checkbox" name="privacyConsent" value="true" required className="mt-1 accent-blue-600" />
                      <span>{t("I agree to the Terms of Use and Privacy Policy.")}</span>
                    </label>
                    {bookingError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{bookingError}</p>}
                    {bookingResult && (
                      <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                        <p>{t("Your token is {label} (queue position {position}).", { label: bookingResult.tokenLabel, position: bookingResult.queuePosition })}</p>
                        <p className="mt-1">{t("Booking reference: {reference}", { reference: bookingResult.bookingReference })}</p>
                        <Link href={`/track-token?reference=${encodeURIComponent(bookingResult.bookingReference)}`} className="mt-2 inline-block font-semibold underline">
                          {t("Track your token")}
                        </Link>
                      </div>
                    )}
                    <button type="submit" disabled={bookingSubmitting || Boolean(bookingResult)} className="h-12 rounded-lg bg-[#2864e8] px-5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
                      {bookingSubmitting ? t("Submitting…") : bookingResult ? t("Token Booked") : t("Get Token")}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function DoctorProfile() {
  const { doctorId } = useParams<{ doctorId: string }>();
  return <DoctorProfileContent key={doctorId} doctorId={doctorId} />;
}

export default function DoctorProfilePage() {
  return (
    <Suspense fallback={<main className="px-6 py-12 text-center text-slate-600">Loading doctor profile…</main>}>
      <DoctorProfile />
    </Suspense>
  );
}
