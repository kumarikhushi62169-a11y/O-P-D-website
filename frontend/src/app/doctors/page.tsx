"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Clock3, MapPin, Search, ShieldCheck, X } from "lucide-react";
import { apiRequest } from "@/lib/api";

type Doctor = {
  id: string;
  name: string;
  specialty: string;
  profileImageUrl: string | null;
  clinic: string;
  city: string;
  timings: string;
  fee: number | null;
  open: boolean;
  verified: boolean;
  initials: string;
};

type DoctorResponse = {
  id: string;
  name: string;
  specialty: string;
  profileImageUrl?: string | null;
  clinic: string;
  city: string;
  timings: string;
  fee: number | null;
  open: boolean;
  verified: boolean;
};

type BookingResult = {
  bookingReference: string;
  tokenLabel: string;
  queuePosition: number;
};

const doctorDisplayOrder = [
  "Sunil Agarwal",
  "Amit Saxena",
  "Amit Gupta",
  "Gargi Gupta Krishak",
  "Amit Tondon",
  "Sunita Malhotra",
  "Vijay Khurana",
  "A. K. GUPTA",
  "Vandana jain",
  "Arun Jain",  
  "Ashutosh Saxena",
  "Arti G. Sharma",
  "Shanu Agarwal",
  "Kamini Khurana",
  "Manvendra Singh Chauhan",
  "A Gupta",
];

const specialtyDisplayOrder = [
  "Pediatrician",
  "Gynecologist",
  "Pulmonologist",
  "Physician",
  "General Physician",
  "Neuro Psychiatrist",
];

function DoctorAvatar({ doctor }: { doctor: Doctor }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="relative h-16 w-16 overflow-hidden rounded-full bg-gradient-to-br from-slate-100 to-slate-200 shadow ring-2 ring-white sm:h-24 sm:w-24">
      {doctor.profileImageUrl && !imageFailed ? (
        <Image
          src={doctor.profileImageUrl}
          alt={doctor.name}
          width={96}
          height={96}
          unoptimized
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span className="grid h-full w-full place-items-center bg-gradient-to-br from-blue-100 to-blue-200 text-3xl font-semibold text-blue-600">
          {doctor.initials[0] ?? "?"}
        </span>
      )}
      {doctor.verified && (
        <span className="absolute -right-0.5 -top-0.5 z-20 flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[8px] font-medium text-slate-600 sm:text-[9px]">
          <ShieldCheck className="h-3 w-3 text-emerald-500" /> Verified
        </span>
      )}
    </div>
  );
}

function DoctorsSearch() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const city = searchParams.get("city") ?? "";
  const [specialty, setSpecialty] = useState("");
  const [availability, setAvailability] = useState("");
  const [priceRange, setPriceRange] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);
  const [bookingError, setBookingError] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<string[]>("/api/doctors/specialties", { signal: controller.signal })
      .then(({ data }) => {
        setSpecialties([...data].sort((left, right) => {
          const leftIndex = specialtyDisplayOrder.indexOf(left);
          const rightIndex = specialtyDisplayOrder.indexOf(right);
          return (leftIndex < 0 ? specialtyDisplayOrder.length : leftIndex)
            - (rightIndex < 0 ? specialtyDisplayOrder.length : rightIndex);
        }));
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setLoadError(error instanceof Error ? error.message : "Could not load search filters.");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setLoadError("");
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (city) params.set("city", city);
      if (specialty) params.set("specialty", specialty);
      if (availability) params.set("availability", availability);
      if (priceRange === "under-500") params.set("maxFee", "499");
      if (priceRange === "500-1000") {
        params.set("minFee", "500");
        params.set("maxFee", "1000");
      }
      if (priceRange === "over-1000") params.set("minFee", "1001");

      apiRequest<DoctorResponse[]>(`/api/doctors?${params}`, { signal: controller.signal })
        .then(({ data }) => {
          setDoctors(data
            .map((doctor) => ({
              ...doctor,
              profileImageUrl: doctor.profileImageUrl ?? null,
              initials: doctor.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
            }))
            .sort((left, right) => {
              const leftIndex = doctorDisplayOrder.indexOf(left.name);
              const rightIndex = doctorDisplayOrder.indexOf(right.name);
              return (leftIndex < 0 ? doctorDisplayOrder.length : leftIndex)
                - (rightIndex < 0 ? doctorDisplayOrder.length : rightIndex);
            }));
        })
        .catch((error: unknown) => {
          if (error instanceof Error && error.name === "AbortError") return;
          setDoctors([]);
          setLoadError(error instanceof Error ? error.message : "Could not load doctors.");
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [availability, city, priceRange, query, specialty]);

  async function submitBooking(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!bookingDoctor) return;

    setBookingError("");
    setBookingResult(null);
    const formData = new FormData(event.currentTarget);
    const ageValue = String(formData.get("age") ?? "").trim();
    setBookingSubmitting(true);

    try {
      const { data } = await apiRequest<BookingResult>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          doctorId: bookingDoctor.id,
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
    } catch (error) {
      setBookingError(error instanceof Error ? error.message : "Could not create the booking.");
    } finally {
      setBookingSubmitting(false);
    }
  }

  const today = new Date();
  const dateValue = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  const todayValue = dateValue(today);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowValue = dateValue(tomorrow);

  const filteredDoctors = doctors;

  return (
    <div className="min-h-[calc(100vh-70px)] bg-white">
      <section className="mx-auto max-w-none px-10 pb-8 pt-7 max-sm:px-4 max-sm:pt-6">
        <h1 className="text-[23px] leading-[30px] font-bold text-slate-900">Search &amp; Filter</h1>
        <form className="mt-6 grid gap-5 md:grid-cols-[0.78fr_1fr]" onSubmit={(event) => event.preventDefault()}>
          <label className="relative block self-center">
            <span className="sr-only">Search doctors</span>
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              type="search"
              aria-label="Search doctors"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-[62px] w-full rounded-2xl border border-slate-200 bg-white pl-12 pr-4 text-[19px] text-slate-700 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100 max-sm:h-14 max-sm:text-base"
              placeholder="Search doctors..."
            />
          </label>
          <div className="grid gap-4">
            <select
              name="specialty"
              aria-label="Filter by specialty"
              value={specialty}
              onChange={(event) => setSpecialty(event.target.value)}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-5 text-[18px] text-slate-700 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 max-sm:h-14 max-sm:px-4 max-sm:text-base"
            >
              <option value="">Specialty</option>
              {specialties.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <select
              name="availability"
              aria-label="Filter by availability"
              value={availability}
              onChange={(event) => setAvailability(event.target.value)}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-5 text-[18px] text-slate-700 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 max-sm:h-14 max-sm:px-4 max-sm:text-base"
            >
              <option value="">Availability</option>
              <option value="available">Available</option>
            </select>
            <select
              name="price"
              aria-label="Filter by price range"
              value={priceRange}
              onChange={(event) => setPriceRange(event.target.value)}
              className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-5 text-[18px] text-slate-700 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 max-sm:h-14 max-sm:px-4 max-sm:text-base"
            >
              <option value="">Price Range</option>
              <option value="under-500">Under ₹500</option>
              <option value="500-1000">₹500 – ₹1000</option>
              <option value="over-1000">₹1000+</option>
            </select>
          </div>
        </form>
      </section>

      <section className="bg-slate-50 px-6 py-6 max-sm:px-4">
        {loadError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
        {loading && <p role="status" className="mb-4 text-sm text-slate-600">Loading doctors…</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {filteredDoctors.map((doctor) => (
            <article key={doctor.id} className="flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/50 transition-all duration-300 hover:shadow-md hover:shadow-slate-300/30">
              <div className="flex flex-col items-center pb-1 pt-3 sm:pt-4">
                <DoctorAvatar doctor={doctor} />
                <h2 className="mt-1.5 max-w-full truncate px-1 text-center text-sm font-bold leading-tight tracking-tight text-slate-900 sm:mt-2 sm:text-base">{doctor.name}</h2>
                <span className={`mt-1 inline-flex max-w-[90%] truncate rounded-full px-2 py-0.5 text-[10px] font-medium sm:text-[11px] ${
                  doctor.specialty === "General Physician"
                    ? "bg-emerald-100 text-emerald-800"
                    : doctor.specialty === "Pulmonologist" || doctor.specialty === "Physician" || doctor.specialty === "Neuro Psychiatrist"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-violet-100 text-violet-800"
                }`}>{doctor.specialty}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 px-2.5 pb-2.5 sm:space-y-2 sm:px-3 sm:pb-3">
                <p className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-600 sm:text-xs">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{doctor.clinic}</span>
                </p>
                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-slate-600 sm:text-xs">
                    <Clock3 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    Timings: {doctor.timings}
                  </span>
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold sm:px-2 sm:text-[10px] ${
                    doctor.open ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${doctor.open ? "bg-emerald-500" : "bg-slate-400"}`} />
                    {doctor.open ? "Open" : "Closed"}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-800 sm:text-xs">{doctor.fee === null ? "Consultation fee not listed" : `₹${doctor.fee} Consultation Fee`}</p>
                <div className="flex flex-col gap-1.5 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingDoctor(doctor);
                      setBookingResult(null);
                      setBookingError("");
                    }}
                    className="min-h-[44px] rounded-lg bg-[#2864e8] px-3 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 active:bg-blue-800 sm:min-h-0 sm:py-2"
                  >
                    Get Token
                  </button>
                  <Link href={`/doctors/${doctor.id}`} className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg border px-3 py-3 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 sm:min-h-0 sm:py-2 ${
                    doctor.open
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 focus:ring-emerald-300"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 focus:ring-slate-300"
                  }`} aria-label={`View OPD status for ${doctor.name}`}>
                    <span className={`h-2 w-2 rounded-full ${doctor.open ? "bg-emerald-500" : "bg-slate-400"}`} />
                    {doctor.open && <span className="rounded border border-emerald-200 bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700">LIVE</span>}
                    OPD Status
                  </Link>
                </div>
              </div>
            </article>
          ))}
          {!loading && !loadError && filteredDoctors.length === 0 && (
            <p className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No doctors match these filters.</p>
          )}
        </div>
      </section>

      {bookingDoctor && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-4" role="presentation" onClick={() => { if (!bookingSubmitting) setBookingDoctor(null); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="booking-title" className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8" onClick={(event) => event.stopPropagation()}>
            <button type="button" aria-label="Close booking form" disabled={bookingSubmitting} onClick={() => setBookingDoctor(null)} className="absolute right-4 top-4 rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"><X className="h-5 w-5" /></button>
            <h2 id="booking-title" className="pr-10 text-2xl font-bold text-slate-900">Book Online Token</h2>
            <p className="mt-1 pr-10 text-sm text-slate-600">Dr. {bookingDoctor.name} · {bookingDoctor.specialty}</p>
            <form className="mt-6 grid gap-5" onSubmit={submitBooking}>
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Date *
                <input type="date" name="date" required min={todayValue} max={tomorrowValue} defaultValue={todayValue} className="h-12 w-full rounded-lg border border-slate-200 px-3" />
                <span className="text-xs font-normal text-slate-500">Available: Today to tomorrow</span>
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  Full Name *
                  <input name="patientName" required autoComplete="name" placeholder="Enter patient's full name" className="h-12 w-full rounded-lg border border-slate-200 px-3 font-normal" />
                </label>
                <label className="grid gap-2 text-sm font-medium text-slate-700">
                  WhatsApp Phone Number *
                  <input name="phone" type="tel" required autoComplete="tel" placeholder="Enter WhatsApp phone number" className="h-12 w-full rounded-lg border border-slate-200 px-3 font-normal" />
                </label>
              </div>
              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium text-slate-700">Age (optional)</legend>
                <div className="grid grid-cols-[1fr_1fr] gap-3">
                  <input name="age" type="number" min="0" placeholder="Age" className="h-12 w-full rounded-lg border border-slate-200 px-3" />
                  <select name="ageUnit" aria-label="Age unit" defaultValue="Years" className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3">
                    <option>Days</option><option>Months</option><option>Years</option>
                  </select>
                </div>
              </fieldset>
              <label className="grid gap-2 text-sm font-medium text-slate-700">
                Address (optional)
                <input name="address" autoComplete="street-address" placeholder="Enter address" className="h-12 w-full rounded-lg border border-slate-200 px-3 font-normal" />
              </label>
              <label className="flex items-start gap-3 text-sm text-slate-600">
                <input type="checkbox" name="privacyConsent" value="true" required className="mt-1 accent-blue-600" />
                <span>I agree to the Terms of Use and Privacy Policy.</span>
              </label>
              {bookingError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{bookingError}</p>}
              {bookingResult && (
                <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <p>Your token is <strong>{bookingResult.tokenLabel}</strong> (queue position {bookingResult.queuePosition}).</p>
                  <p className="mt-1">Booking reference: <strong>{bookingResult.bookingReference}</strong></p>
                  <Link href={`/track-token?reference=${encodeURIComponent(bookingResult.bookingReference)}`} className="mt-2 inline-block font-semibold underline">
                    Track your token
                  </Link>
                </div>
              )}
              <button type="submit" disabled={bookingSubmitting || Boolean(bookingResult)} className="h-12 rounded-lg bg-[#2864e8] px-5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
                {bookingSubmitting ? "Submitting…" : bookingResult ? "Token Booked" : "Get Token"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DoctorsPage() {
  return (
    <Suspense fallback={<section className="px-6 py-12 text-center text-slate-600">Loading doctor search…</section>}>
      <DoctorsSearch />
    </Suspense>
  );
}
