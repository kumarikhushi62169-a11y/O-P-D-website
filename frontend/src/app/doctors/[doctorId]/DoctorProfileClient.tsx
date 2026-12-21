"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CircleCheck, Clock3, MapPin, Sparkles, TicketCheck, UserRound, X } from "lucide-react";
import { io } from "socket.io-client";
import { API_BASE_URL, apiRequest } from "@/lib/api";
import doctorRecords from "@/data/doctors.json";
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
  verified: boolean;
  queue: {
    appointmentDate: string;
    status: "serving" | "waiting" | "no-patients";
    servingToken: string | null;
    servingTokenNumber: number | null;
    waitingCount: number;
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
  return { appointmentDate: currentIndiaDate(), status: "no-patients", servingToken: null, servingTokenNumber: null, waitingCount: 0 };
}

function DoctorProfileContent({ doctorId }: { doctorId: string }) {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialRecord = doctorRecords.find((record) => record.id === doctorId);
  const [doctor, setDoctor] = useState<DoctorProfileData | null>(() => initialRecord ? { ...initialRecord, queue: emptyQueue() } : null);
  const [scheduleNow, setScheduleNow] = useState(() => new Date());
  const [failedProfileImageUrl, setFailedProfileImageUrl] = useState<string | null>(null);
  const [bookingOpen, setBookingOpen] = useState(searchParams.get("open") === "book");
  const [bookingError, setBookingError] = useState("");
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
    const intervalId = window.setInterval(() => setScheduleNow(new Date()), 30000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (!doctor?.clinicId) return;
    const socket = io(API_BASE_URL, { withCredentials: true });
    socket.on("connect", () => socket.emit("doctor:join", { doctorId, clinicId: doctor.clinicId }));
    socket.on("doctor:queue:update", (update: {
      doctorId: string;
      clinicId: string;
      appointmentDate: string;
      tokenNumber: number;
      status: string;
    }) => {
      if (update.doctorId !== doctorId
        || update.clinicId !== doctor.clinicId
        || update.appointmentDate !== currentIndiaDate()) return;

      setDoctor((current) => {
        if (!current) return current;
        if (update.status === "serving") {
          return {
            ...current,
            queue: {
              ...current.queue,
              status: "serving",
              servingTokenNumber: update.tokenNumber,
              servingToken: `A-${String(update.tokenNumber).padStart(3, "0")}`,
            },
          };
        }
        if (["completed", "cancelled", "waiting"].includes(update.status)
          && current.queue.servingTokenNumber === update.tokenNumber) {
          return {
            ...current,
            queue: { ...current.queue, status: current.queue.waitingCount ? "waiting" : "no-patients", servingTokenNumber: null, servingToken: null },
          };
        }
        return current;
      });
    });
    return () => { socket.disconnect(); };
  }, [doctor?.clinicId, doctorId]);

  async function submitBooking(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!doctor) return;

    setBookingError("");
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
          patientMobile: formData.get("phone"),
          patientAge: ageValue || undefined,
          patientAgeUnit: formData.get("ageUnit"),
          patientAddress: formData.get("address"),
          privacyConsent: formData.get("privacyConsent") === "true",
        }),
      });
      setBookingResult(data);
      void refreshDoctor();
    } catch (error) {
      setBookingError(error instanceof Error ? t(error.message) : t("Could not create the booking."));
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
  const opdStatus = doctor ? getOpdScheduleStatus(doctor, scheduleNow) : "unavailable";
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const opdTimings = doctor?.workingDays?.length && doctor.opdSessions?.length && opdStatus !== "unavailable"
    ? `${doctor.workingDays.map((day) => t(weekdays[day])).join(", ")} · ${doctor.opdSessions.map((session) => `${session.startTime}-${session.endTime}`).join(", ")}`
    : doctor?.timings || t("Not listed");

  return (
    <main className="min-h-[calc(100vh-70px)] bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link href="/doctors" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-700">
          <ArrowLeft className="h-4 w-4" /> {t("Back to doctors")}
        </Link>
        {!doctor && <p role="alert" className="mt-8 text-slate-600">{t("Doctor profile not found.")}</p>}
        {doctor && (
          <>
            <section className="mt-6 grid items-stretch gap-6 lg:grid-cols-[0.8fr_1.2fr]">
              <ScrollReveal className="h-full">
              <article className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
                <div className="flex items-start gap-5">
                  <div className="relative h-20 w-20 shrink-0">
                    <div className="grid h-full w-full place-items-center overflow-hidden rounded-full bg-blue-50 text-blue-700">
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
                        <UserRound className="h-11 w-11" strokeWidth={1.5} />
                      )}
                    </div>
                    {doctor.verified && (
                      <span className="absolute left-1/2 top-0 z-20 flex -translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-medium text-slate-600">
                        <CircleCheck className="h-3 w-3 shrink-0 text-emerald-500" /> {t("Verified")}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-bold text-slate-900">{doctor.name}</h1>
                    </div>
                    <p className="mt-2 inline-flex rounded-full bg-violet-50 px-3 py-1 text-sm font-medium text-violet-700">{doctor.specialty}</p>
                    {doctor.qualification && <p className="mt-2 text-sm text-slate-600">{t("Qualification")}: {doctor.qualification}</p>}
                    {doctor.yearsExperience !== null && doctor.yearsExperience !== undefined && (
                      <p className="mt-1 text-sm text-slate-600">{t("{years} years of experience", { years: doctor.yearsExperience })}</p>
                    )}
                  </div>
                </div>
                <div className="mt-7 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
                  <p className="flex items-start gap-3 text-sm text-slate-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /><span><strong className="block text-slate-900">{doctor.clinic}</strong>{doctor.clinicAddress}</span></p>
                  <p className="flex items-start gap-3 text-sm text-slate-600"><Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /><span><strong className="block text-slate-900">{t("OPD Timings")}</strong>{opdTimings}</span></p>
                </div>
                <div className="mt-5 rounded-xl bg-blue-50/70 p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-blue-700">{t("Specialization")}</h2>
                  <p className="mt-1 font-semibold text-slate-900">{doctor.specialty || t("Not listed")}</p>
                </div>
                <p className="mt-6 text-lg font-bold text-slate-900">{doctor.fee === null ? t("Consultation fee not listed") : t("₹{fee} Consultation Fee", { fee: doctor.fee })}</p>
                <button type="button" onClick={() => { setBookingOpen(true); setBookingResult(null); setBookingError(""); }} className="mt-6 h-12 w-full rounded-lg bg-[#2864e8] font-semibold text-white transition hover:bg-blue-700 sm:w-auto sm:px-8">
                  {t("Get Token")}
                </button>
              </article>
              </ScrollReveal>

              <ScrollReveal className="h-full">
              <section className="h-full rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-8" aria-live="polite">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t("OPD Status")}</p>
                    <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">{doctor.name}</h2>
                  </div>
                  <span className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                    opdStatus === "open" ? "bg-emerald-50 text-emerald-700" : opdStatus === "closed" ? "bg-rose-50 text-rose-700" : opdStatus === "paused" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"
                  }`}>
                    {opdStatus === "open" ? t("LIVE / OPEN") : opdStatus === "closed" ? t("Closed") : opdStatus === "paused" ? t("Paused") : t("Schedule Unavailable")}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 sm:p-6 mb-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3 sm:mb-4">{t("Currently Serving")}</p>
                  {opdStatus === "open" && doctor.queue.servingTokenNumber !== null ? (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1">{t("Token No.")}</p>
                        <p className="text-3xl font-extrabold tracking-tight text-slate-900">#{String(doctor.queue.servingTokenNumber).padStart(3, "0")}</p>
                      </div>
                      {doctor.queue.waitingCount > 0 && (
                        <div className="text-right">
                          <p className="text-xs font-medium text-slate-500">{t("Next Token")}</p>
                          <p className="text-sm font-semibold text-slate-900">#{String(doctor.queue.servingTokenNumber + 1).padStart(3, "0")}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm font-medium text-slate-600">
                      {opdStatus === "open" ? t("No patient currently serving") : opdStatus === "closed" ? t("OPD is currently closed.") : opdStatus === "paused" ? t("OPD is currently paused.") : t("Schedule Unavailable")}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  <div className="rounded-xl p-4 sm:p-6 bg-slate-50 border border-slate-200">
                    <dt className="text-xs text-slate-500 mb-1">{t("Waiting Patients")}</dt>
                    <dd className="text-2xl font-bold text-slate-900">{doctor.queue.waitingCount}</dd>
                  </div>
                  <div className="rounded-xl p-4 sm:p-6 bg-slate-50 border border-slate-200">
                    <dt className="text-xs text-slate-500 mb-1">{t("Queue Date")}</dt>
                    <dd className="text-sm font-semibold text-slate-900">{doctor.queue.appointmentDate}</dd>
                  </div>
                </div>

                {doctor.queue.waitingCount > 0 && doctor.queue.servingTokenNumber !== null && (
                  <div className="mb-6">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-500">{t("Queue Progress")}</span>
                      <span className="text-slate-500">{doctor.queue.servingTokenNumber}/{doctor.queue.servingTokenNumber + doctor.queue.waitingCount}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                      <div className="bg-blue-600 h-2 rounded-full transition-all duration-300" style={{ width: Math.min(100, (doctor.queue.servingTokenNumber / (doctor.queue.servingTokenNumber + doctor.queue.waitingCount)) * 100) + "%" }}></div>
                    </div>
                  </div>
                )}

                <p className="text-xs text-slate-400"><strong className="font-medium">{t("Last updated")}:</strong> {new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })}</p>

                <button type="button" onClick={() => { setTrackOpen((open) => !open); setTrackingError(""); setTrackingToken(null); }} className="mt-4 w-full sm:w-auto inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-blue-100 text-blue-700 font-semibold transition hover:bg-blue-200 cursor-pointer">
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
                      <label className="grid gap-2 text-sm font-medium text-slate-700">
                        {t("WhatsApp Phone Number *")}
                        <input name="phone" type="tel" required autoComplete="tel" placeholder={t("Enter WhatsApp phone number")} className="h-12 w-full rounded-lg border border-slate-200 px-3 font-normal" />
                      </label>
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
