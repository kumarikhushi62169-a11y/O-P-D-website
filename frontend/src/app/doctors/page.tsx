"use client";

import Link from "next/link";
import Image from "next/image";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CircleCheck, Clock3, MapPin, Search, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import doctorRecords from "@/data/doctors.json";
import { ScrollReveal } from "@/components/ScrollReveal";
import { matchesWordPrefix } from "@/lib/search";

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

type BookingResult = {
  bookingReference: string;
  tokenLabel: string;
  queuePosition: number;
};

const allDoctors: Doctor[] = doctorRecords
  .map((doctor) => ({
    ...doctor,
    profileImageUrl: doctor.profileImageUrl ?? null,
    initials: doctor.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
  }))
  .sort((left, right) => left.name.localeCompare(right.name));

function DoctorAvatar({ doctor, loadEagerly = false }: { doctor: Doctor; loadEagerly?: boolean }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="relative h-[88px] w-[80px] shrink-0 sm:h-[108px] sm:w-24">
      <div className="h-full w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 shadow-sm ring-1 ring-blue-100">
        {doctor.profileImageUrl && !imageFailed ? (
          <Image
            src={doctor.profileImageUrl}
            alt={doctor.name}
            width={96}
            height={96}
            unoptimized
            loading={loadEagerly ? "eager" : "lazy"}
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <span className="grid h-full w-full place-items-center bg-gradient-to-br from-blue-100 to-blue-200 text-3xl font-semibold text-blue-600">
            {doctor.initials[0] ?? "?"}
          </span>
        )}
      </div>
    </div>
  );
}

function DoctorsSearch() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [doctors, setDoctors] = useState(allDoctors);
  const [specialty, setSpecialty] = useState("");
  const [availability, setAvailability] = useState("");
  const [priceRange, setPriceRange] = useState("");
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);
  const [bookingError, setBookingError] = useState("");
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const refreshDoctors = async () => {
      try {
        const { data } = await apiRequest<Omit<Doctor, "initials">[]>("/api/doctors?limit=100");
        if (!active) return;
        setDoctors(data.map((doctor) => ({
          ...doctor,
          initials: doctor.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase(),
        })).sort((left, right) => left.name.localeCompare(right.name)));
      } catch {
        // Keep the local doctor catalog visible when the live API is unavailable.
      }
    };

    void refreshDoctors();
    const intervalId = window.setInterval(() => void refreshDoctors(), 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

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

  const specialties = [...new Set(doctors.map((doctor) => doctor.specialty))]
    .sort((left, right) => left.localeCompare(right));
  const cities = [...new Set(doctors.map((doctor) => doctor.city))]
    .sort((left, right) => left.localeCompare(right));
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredDoctors = doctors.filter((doctor) => {
    if (city && doctor.city.toLocaleLowerCase() !== city.toLocaleLowerCase()) return false;
    if (specialty && doctor.specialty !== specialty) return false;
    if (availability === "available" && !doctor.open) return false;
    if (priceRange === "under-500" && (doctor.fee === null || doctor.fee >= 500)) return false;
    if (priceRange === "500-1000" && (doctor.fee === null || doctor.fee < 500 || doctor.fee > 1000)) return false;
    if (priceRange === "over-1000" && (doctor.fee === null || doctor.fee <= 1000)) return false;
    if (normalizedQuery && ![doctor.name, doctor.specialty, doctor.clinic, doctor.city]
      .some((value) => matchesWordPrefix(value, normalizedQuery))) return false;
    return true;
  });

  return (
    <div className="doctors-responsive-page min-h-[calc(100vh-70px)] w-full min-w-0 max-w-full overflow-x-clip bg-background">
      <section className="relative isolate overflow-hidden bg-[linear-gradient(115deg,#F5F9FF_0%,#EAF4FF_58%,#D9EAFF_100%)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
          <Image
            src="/doctors-hero-reference.png"
            alt=""
            fill
            unoptimized
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden sm:block"
          style={{ background: "linear-gradient(90deg, #F5F9FF 0%, #F5F9FF 14%, rgba(245,249,255,0.88) 23%, rgba(245,249,255,0.48) 32%, rgba(245,249,255,0.12) 41%, transparent 50%)" }}
        />
        <div className="relative mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 sm:pt-7 sm:pb-[4.5rem] lg:px-8 lg:pt-8 lg:pb-20">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-sm font-semibold text-primary shadow-sm">
            <CircleCheck className="h-4 w-4" />
            Our Specialists
          </p>
          <h1 className="mt-3 max-w-2xl text-[clamp(2rem,3.3vw,2.75rem)] leading-[1.04] font-extrabold tracking-[-0.035em] text-navy">
            Find the right
            <br />
            <span className="text-primary">specialist</span>
          </h1>
          <p className="mt-2 max-w-[390px] text-base leading-relaxed text-slate-600 sm:text-lg">
            Choose from our experienced doctors and book your OPD token instantly.
          </p>
          <div aria-hidden="true" className="relative mt-5 aspect-[16/5] min-h-24 overflow-hidden rounded-xl shadow-sm sm:hidden">
            <Image
              src="/doctors-hero-reference.png"
              alt=""
              fill
              unoptimized
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <form className="mt-8 grid gap-2.5 rounded-2xl border border-blue-100 bg-white p-3 shadow-[0_12px_30px_rgba(15,60,120,0.1)] sm:grid-cols-[minmax(0,1fr)_170px_auto] sm:gap-3 sm:p-4" onSubmit={(event) => event.preventDefault()}>
          <label className="relative block min-w-0">
            <span className="sr-only">Search doctors</span>
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              type="search"
              aria-label="Search doctors"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-12 w-full min-w-0 rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-base text-slate-700 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
              placeholder="Search doctor, specialty or clinic..."
            />
          </label>
          <label className="min-w-0">
            <span className="sr-only">Select city</span>
            <select
              name="city"
              aria-label="Select city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-base text-slate-700 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">All cities</option>
              {cities.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-semibold text-white transition hover:bg-[#0757B7] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2">
            Search <Search className="h-4 w-4" />
          </button>
        </form>
      </section>

      <section className="mx-auto grid w-full max-w-7xl grid-cols-1 items-start gap-5 px-4 pb-12 pt-6 sm:px-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6 lg:px-8 lg:pt-8">
        <aside className="h-fit rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_8px_24px_rgba(15,60,120,0.05)] sm:p-5">
          <h2 className="text-lg font-bold text-navy">Filter Doctors</h2>
          <fieldset className="mt-4 border-t border-slate-100 pt-4">
            <legend className="text-[17px] font-semibold text-slate-800">Specialization</legend>
            <div className="mt-2 space-y-2">
              {specialties.map((item) => (
                <label key={item} className="flex cursor-pointer items-start gap-2 text-[15px] leading-5 text-slate-600">
                  <input
                    type="checkbox"
                    checked={specialty === item}
                    onChange={(event) => setSpecialty(event.target.checked ? item : "")}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#0866D5]"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-4 border-t border-slate-100 pt-4">
            <legend className="text-[17px] font-semibold text-slate-800">Availability</legend>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[15px] text-slate-600">
              <input
                type="checkbox"
                checked={availability === "available"}
                onChange={(event) => setAvailability(event.target.checked ? "available" : "")}
                className="h-4 w-4 accent-[#0866D5]"
              />
              Available today
            </label>
          </fieldset>
          <fieldset className="mt-4 border-t border-slate-100 pt-4">
            <legend className="text-[17px] font-semibold text-slate-800">Consultation Fee</legend>
            <div className="mt-2 space-y-2">
              {[
                ["under-500", "Under ₹500"],
                ["500-1000", "₹500 – ₹1000"],
                ["over-1000", "₹1000+"],
              ].map(([value, label]) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 text-[15px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={priceRange === value}
                    onChange={(event) => setPriceRange(event.target.checked ? value : "")}
                    className="h-4 w-4 accent-[#0866D5]"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </aside>

        <div className="min-w-0">
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {filteredDoctors.map((doctor, index) => (
            <ScrollReveal key={doctor.id} className="h-full" delay={(index % 4) * 70}>
              <article className="flex h-full min-h-[236px] min-w-0 flex-col rounded-2xl border border-blue-100 bg-white p-3 shadow-[0_8px_24px_rgba(15,60,120,0.06)] transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_14px_30px_rgba(15,60,120,0.1)] sm:p-4">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <DoctorAvatar doctor={doctor} loadEagerly={index < 6} />
                  <div className="min-w-0 flex-1">
                    <h3 className="flex min-w-0 items-center gap-1 truncate text-[17px] font-bold leading-tight text-navy">
                      <span className="truncate">{doctor.name}</span>
                      {doctor.verified && <CircleCheck aria-label="Verified doctor" className="h-4 w-4 shrink-0 text-emerald-500" />}
                    </h3>
                    <p className="mt-1 truncate text-sm font-medium text-slate-600 sm:text-base">{doctor.specialty}</p>
                    <p className="mt-2 text-sm font-semibold text-slate-800">
                      {doctor.fee === null ? "Fee not listed" : `₹${doctor.fee} Consultation`}
                    </p>
                    <p className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                      doctor.open ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                    }`}>
                      {doctor.open ? "Available Today" : "Currently Closed"}
                    </p>
                    <p className="mt-2 flex min-w-0 items-center gap-1 text-xs leading-5 text-slate-600">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{doctor.clinic}</span>
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs leading-5 text-slate-600">
                      <Clock3 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {doctor.timings}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Link
                    href={`/doctors/${doctor.id}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-blue-200 bg-white px-2 text-sm font-semibold text-primary transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-300"
                    aria-label={`View profile for ${doctor.name}`}
                  >
                    View Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingDoctor(doctor);
                      setBookingResult(null);
                      setBookingError("");
                    }}
                    className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-primary px-2 text-sm font-semibold text-white transition hover:bg-[#0757B7] focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                  >
                    Book Token <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </article>
            </ScrollReveal>
          ))}
          {filteredDoctors.length === 0 && (
            <p className="col-span-full rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No doctors match these filters.</p>
          )}
          </div>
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
