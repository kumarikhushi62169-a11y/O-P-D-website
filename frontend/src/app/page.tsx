"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardCheck, Eye, MapPin, Search, ShieldCheck, Star, Stethoscope, UsersRound, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import doctorRecords from "@/data/doctors.json";
import { ScrollReveal } from "@/components/ScrollReveal";
import { matchesWordPrefix } from "@/lib/search";

const testimonials = [
  {
    quote: "MKite has reduced chaos in our waiting area. Patients book tokens from home and know exactly when to come. Our OPD runs smoothly now.",
    name: "Dr. Rajesh Kumar",
    qualification: "MBBS, MD (General Medicine)",
  },
  {
    quote: "The real-time queue and token system is a game-changer. Fewer complaints, happier patients, and I can focus on what I do best—treating people.",
    name: "Dr. Priya Sharma",
    qualification: "BDS, MDS (Dental)",
  },
  {
    quote: "Simple to use for both staff and patients. We switched to MKite last year and have never looked back. Highly recommend for any clinic.",
    name: "Dr. Amit Verma",
    qualification: "MBBS, DNB (Pediatrics)",
  },
];

const heroSlides = [
  { src: "/hospital-ward.jpg", alt: "Bright hospital ward with patient beds", imageClass: "object-cover object-center" },
  { src: "/clinic-reception.jpg", alt: "Modern hospital reception area", imageClass: "object-cover object-center" },
  { src: "/doctors-team-cc0.jpg", alt: "Three doctors discussing patient care", imageClass: "object-cover object-center" },
  { src: "/about-clinic.png", alt: "MKite OPD Care clinic building", imageClass: "object-cover object-center" },
] as const;

type DoctorSuggestion = {
  id: string;
  name: string;
  specialty: string;
  clinic: string;
};

export default function Home() {
  const router = useRouter();
  const [testimonial, setTestimonial] = useState(0);
  const [heroSlide, setHeroSlide] = useState(0);
  const activeHeroSlide = heroSlide % heroSlides.length;
  const [city, setCity] = useState("Agra");
  const [query, setQuery] = useState("");
  const cities = [...new Set(doctorRecords.map((doctor) => doctor.city))].sort((left, right) => left.localeCompare(right));
  const searchTerm = query.trim().toLocaleLowerCase();
  const suggestions: DoctorSuggestion[] = searchTerm.length < 2 ? [] : doctorRecords
    .filter((doctor) => (!city || doctor.city.toLocaleLowerCase() === city.toLocaleLowerCase())
      && [doctor.name, doctor.specialty, doctor.clinic, doctor.city]
      .some((value) => matchesWordPrefix(value, searchTerm)))
    .slice(0, 6)
    .map(({ id, name, specialty, clinic }) => ({ id, name, specialty, clinic }));

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const intervalId = window.setInterval(() => {
      setHeroSlide((current) => (current + 1) % heroSlides.length);
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const intervalId = window.setInterval(() => {
      setTestimonial((current) => (current + 1) % testimonials.length);
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, []);

  function submitDoctorSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (city) params.set("city", city);
    router.push(`/doctors?${params.toString()}`);
  }

  function doctorResultsHref(doctorName: string): string {
    const params = new URLSearchParams({ q: doctorName });
    if (city) params.set("city", city);
    return `/doctors?${params.toString()}`;
  }

  function updateSearchQuery(value: string): void {
    setQuery(value);
  }

  const changeTestimonial = (offset: number) => {
    setTestimonial((current) => (current + offset + testimonials.length) % testimonials.length);
  };

  return (
    <>
      <section className="home-responsive-page relative w-full min-w-0 overflow-hidden bg-[linear-gradient(115deg,#EAF4FF_0%,#F5F9FF_48%,#EAF4FF_100%)] pb-12 pt-12 sm:pb-16 sm:pt-16">
        <div className="mx-auto w-full max-w-[1440px] min-w-0 px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 md:grid-cols-[1.1fr_0.9fr] md:gap-8">
            <div className="min-w-0">
              <ScrollReveal>
                <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#E2F5F3] px-4 py-2 text-xs font-bold text-[#147A75] sm:text-sm"><CheckCircle2 className="h-4 w-4" />Your Health, Our Priority</p>
                <h1 className="max-w-2xl text-[clamp(2rem,4.2vw,3.8rem)] leading-[1.02] font-extrabold tracking-[-0.045em] text-navy">Find Your Doctor.<br /><span className="text-primary">Skip the Waiting.</span></h1>
                <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:mt-6 sm:text-lg">Book virtual tokens instantly. Skip the waiting room and track your position in real-time.</p>
              </ScrollReveal>
              <div className="relative mt-7 w-full min-w-0 sm:mt-9">
                <ScrollReveal className="w-full min-w-0" delay={120}>
                  <form onSubmit={submitDoctorSearch} className="grid min-h-[76px] w-full min-w-0 grid-cols-1 overflow-hidden rounded-2xl border border-blue-100 bg-white p-2 shadow-[0_16px_38px_rgba(23,87,172,0.13)] transition-colors focus-within:border-blue-300 sm:grid-cols-[minmax(120px,150px)_minmax(0,1fr)] md:grid-cols-[150px_minmax(0,1fr)_165px] md:p-0">
                    <label className="flex min-h-[48px] min-w-0 items-center gap-2 rounded-t-xl border-b border-slate-200 bg-[#F8FBFF] px-3 sm:rounded-t-none sm:border-b-0 sm:border-r sm:px-4 md:h-full md:rounded-l-2xl md:border-r">
                      <MapPin className="h-5 w-5 shrink-0 text-primary" />
                      <span className="sr-only">Select city</span>
                      <select name="city" aria-label="Select city" value={city} onChange={(event) => setCity(event.target.value)} className="w-full min-w-0 appearance-auto bg-transparent text-sm font-bold text-[#17447f] outline-none sm:text-base">
                        <option value="">All cities</option>
                        <option value="Agra">Agra</option>
                        {cities.filter((item) => item !== "Agra").map((item) => <option key={item} value={item}>{item}</option>)}
                      </select>
                    </label>
                    <label className="relative z-20 flex min-h-[56px] min-w-0 items-center gap-3 border-b border-slate-200 bg-white px-3 sm:border-b-0 sm:px-4 md:border-r">
                      <Search className="h-5 w-5 shrink-0 text-[#8ba4c4]" />
                      <span className="sr-only">Search doctors</span>
                      <input name="q" value={query} onChange={(event) => updateSearchQuery(event.target.value)} aria-label="Search doctors" autoComplete="off" className="w-full min-w-0 text-sm text-slate-700 outline-none placeholder:text-slate-400 sm:text-base" placeholder="Doctor, clinic, or specialty..." />
                    </label>
                    <button className="flex min-h-[46px] min-w-0 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-xs font-bold text-white transition-colors hover:bg-blue-700 focus-visible:bg-blue-700 sm:col-span-2 sm:text-sm md:col-span-1 md:h-full md:rounded-l-none md:rounded-r-2xl" type="submit">Search Doctor <ArrowRight className="h-4 w-4 shrink-0" /></button>
                  </form>
                </ScrollReveal>
                {suggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl" aria-label="Matching doctors">
                    {suggestions.map((doctor) => (
                      <li key={doctor.id}>
                        <Link href={doctorResultsHref(doctor.name)} className="block border-b border-slate-100 px-5 py-3 last:border-0 hover:bg-blue-50">
                          <span className="block font-semibold text-slate-900">{doctor.name}</span>
                          <span className="mt-0.5 block text-sm text-slate-500">{doctor.specialty}{doctor.clinic ? ` · ${doctor.clinic}` : ""}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-slate-600"><span className="text-primary">Instant booking</span><span className="text-slate-300">•</span><span className="text-primary">Live tracking</span></p>
            </div>
              <ScrollReveal className="relative mx-auto w-[95%] max-w-[600px] lg:max-w-none" delay={160}>
                <div role="region" aria-roledescription="carousel" aria-label="Healthcare images" className="w-full">
                  <div className="relative aspect-[1.45/1] rounded-[28px] border-[7px] border-white bg-[#a8d2ed] shadow-[0_24px_65px_rgba(22,75,142,0.20)]">
                    <div className="absolute inset-0 overflow-hidden rounded-[21px]">
                    {heroSlides.map((slide, index) => (
                      <Image
                        key={slide.src}
                        src={slide.src}
                        alt={index === activeHeroSlide ? slide.alt : ""}
                        aria-hidden={index !== activeHeroSlide}
                        fill
                        unoptimized
                        priority={index === 0}
                        sizes="(max-width: 1024px) 100vw, 48vw"
                        className={`transition-opacity duration-700 ${slide.imageClass} ${index === activeHeroSlide ? "opacity-100" : "opacity-0"}`}
                      />
                    ))}
                    </div>
                    <div className="absolute right-3 top-[2%] z-10 flex -translate-y-1/2 items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-lg sm:right-5 sm:gap-4 sm:px-4 sm:py-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-100 text-primary sm:h-12 sm:w-12"><UsersRound className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                      <span><strong className="block text-lg leading-tight text-slate-950 sm:text-xl">100K+</strong><span className="text-xs text-slate-500 sm:text-sm">Happy Patients</span></span>
                    </div>
                    <div className="absolute bottom-3 left-3 z-10 flex translate-y-[65%] items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-lg sm:bottom-5 sm:left-5 sm:gap-4 sm:px-4 sm:py-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-100 text-primary sm:h-12 sm:w-12"><Stethoscope className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                      <span><strong className="block text-lg leading-tight text-slate-950 sm:text-xl">25+</strong><span className="text-xs text-slate-500 sm:text-sm">Specialist Doctors</span></span>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      aria-label="Previous hero image"
                      onClick={() => setHeroSlide((current) => (current - 1 + heroSlides.length) % heroSlides.length)}
                      className="grid h-10 w-10 place-items-center rounded-full border border-blue-100 bg-white text-navy shadow-sm transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <div className="flex items-center gap-2" aria-label="Choose hero image">
                      {heroSlides.map((slide, index) => (
                        <button
                          key={slide.src}
                          type="button"
                          aria-label={`Show hero image ${index + 1}`}
                          aria-pressed={index === activeHeroSlide}
                          onClick={() => setHeroSlide(index)}
                          className={`h-3 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${index === activeHeroSlide ? "w-7 bg-primary" : "w-3 bg-slate-300 hover:bg-slate-400"}`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      aria-label="Next hero image"
                      onClick={() => setHeroSlide((current) => (current + 1) % heroSlides.length)}
                      className="grid h-10 w-10 place-items-center rounded-full border border-blue-100 bg-white text-navy shadow-sm transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <ArrowRight className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </ScrollReveal>
            </div>
            <ScrollReveal className="relative z-10 mx-auto mt-9 grid w-full min-w-0 max-w-[1024px] grid-cols-1 overflow-hidden rounded-2xl border border-blue-100 bg-[#F8FBFF] shadow-[0_14px_35px_rgba(15,60,120,0.10)] sm:mt-12 md:grid-cols-3">
              {[
                [UsersRound, "Trusted by", "100K+", "Happy Patients", "bg-[#DDF5F3]", "text-teal"],
                [Stethoscope, "Our Network", "25+", "Specialist Doctors", "bg-[#dce7ff]", "text-primary"],
                [ShieldCheck, "Security", "100%", "Secure Payments", "bg-[#dfe9ff]", "text-primary"],
              ].map(([Icon, kicker, value, label, iconBg, iconColor]) => (
                <div key={String(label)} className={`group/stat relative z-0 flex min-w-0 items-center justify-center gap-3 border-b border-blue-100 px-3 py-5 transition-transform duration-300 ease-out hover:z-10 hover:scale-[1.02] last:border-b-0 md:border-b-0 md:px-2 md:py-6 lg:gap-4 lg:px-6 ${String(label) === "Per Visit" ? "md:translate-y-[3px]" : ""}`}>
                  <span className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl md:h-14 md:w-14 lg:h-16 lg:w-16 ${String(iconBg)}`}><Icon className={`h-6 w-6 lg:h-8 lg:w-8 ${String(iconColor)} stroke-[2.5]`} />{String(label) === "Per Visit" && <Zap aria-hidden="true" className="absolute -right-0.5 top-0.5 h-3.5 w-3.5 fill-amber-400 text-amber-500" />}</span>
                  <div className="min-w-0 text-left"><p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 sm:text-xs">{String(kicker)}</p><p className={`mt-1 text-2xl leading-none font-bold lg:text-[31px] ${String(kicker) === "Trusted by" ? "text-teal" : "text-primary"}`}>{String(value)}</p><p className="mt-2 text-xs text-slate-600">{String(label)}</p></div>
                  {String(label) !== "Secure Payments" && <span aria-hidden="true" className="absolute bottom-1/2 right-0 hidden h-20 w-px translate-y-1/2 bg-blue-100 md:block" />}
                </div>
              ))}
            </ScrollReveal>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-[clamp(1.75rem,5vw,2.375rem)] leading-tight font-bold text-slate-900">How It Works</h2>
            <p className="mt-4 text-base text-slate-600 sm:text-xl">Get your virtual token in 3 simple steps</p>
          </ScrollReveal>
          <div className="mt-10 grid gap-5 sm:mt-12 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {[
              ["Search Doctor", "Find your doctor by name, specialty, or clinic location using our smart search."],
              ["Book Token", "Get your digital OPD token instantly. No phone calls, no physical queues."],
              ["Track & Visit", "Monitor live queue status and visit the clinic only when it's your turn."],
            ].map(([title, text], index) => (
              <ScrollReveal key={String(title)} className="h-full" delay={index * 120}>
                <article className="h-full min-h-[235px] rounded-2xl border border-blue-200 bg-[linear-gradient(145deg,#E5F0FF,#EAF4FF)] p-6 shadow-[0_8px_24px_rgba(18,64,126,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-[0_16px_35px_rgba(18,64,126,0.11)] sm:p-7">
                  <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-primary"><span className="text-sm font-extrabold">{index + 1}</span></span>
                  <h3 className="mt-5 flex items-center gap-2 text-lg font-bold text-navy">
                    {index === 0 ? <Search className="h-5 w-5 text-primary" /> : index === 1 ? <ClipboardCheck className="h-5 w-5 text-teal" /> : <Eye className="h-5 w-5 text-primary" />}
                    {String(title)}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{String(text)}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto my-10 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal className="w-full">
        <div className="relative flex min-h-[390px] w-full flex-col items-center overflow-hidden rounded-[28px] bg-[radial-gradient(ellipse_at_50%_45%,#1A68C9_0%,#0B2F63_72%)] px-5 pt-12 text-center text-white shadow-[0_20px_50px_rgba(11,47,99,0.2)] sm:min-h-[420px] sm:pt-14">
          <div aria-hidden="true" className="absolute left-1/2 top-10 -translate-x-1/2 text-blue-400 drop-shadow-lg">
            <ShieldCheck className="h-[70px] w-[70px] fill-[#3479ed] stroke-blue-200 stroke-[2.4] max-sm:h-14 max-sm:w-14" />
          </div>
          <div aria-hidden="true" className="absolute left-[7%] top-[150px] hidden text-blue-400 opacity-40 sm:block">
            <ShieldCheck className="h-[84px] w-[84px] fill-[#3479ed] stroke-blue-200 stroke-[2.4]" />
          </div>
          <div aria-hidden="true" className="absolute right-[7%] top-[150px] hidden text-blue-400 opacity-40 sm:block">
            <ShieldCheck className="h-[84px] w-[84px] fill-[#3479ed] stroke-blue-200 stroke-[2.4]" />
          </div>
          <h2 className="relative mt-[74px] text-3xl leading-tight font-bold tracking-tight sm:mt-[88px] sm:text-[45px]">Are you a Doctor?</h2>
          <p className="relative mt-4 max-w-[760px] text-[19px] leading-[1.4] text-blue-100 max-sm:mt-3 max-sm:text-sm">Join hundreds of doctors using MKite to streamline their OPD and<br className="max-sm:hidden" /> improve patient experience.</p>
          <Link href="/register/doctor" className="relative mt-7 flex min-h-12 min-w-0 items-center justify-center gap-4 rounded-xl bg-white px-7 text-sm font-bold text-[#2145a0] shadow-sm transition hover:bg-blue-50 sm:mt-8 sm:h-[58px] sm:min-w-[250px] sm:text-base">
            Register Your Clinic <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
        </ScrollReveal>
      </section>

      <section className="bg-[#F8FAFC] py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center">
            <p className="text-sm font-semibold text-primary">Testimonials</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">What Doctors Say</h2>
            <p className="mt-3 text-slate-600">See why doctors trust MKite to manage their OPD and serve patients better.</p>
          </ScrollReveal>
          <div className="relative mt-8 px-8 sm:px-14">
            <ScrollReveal className="rounded-2xl border border-slate-200 bg-white px-6 py-8 text-left shadow-[0_12px_28px_rgba(15,23,42,0.12)] sm:min-h-[330px] sm:px-14 sm:py-10">
            <div className="flex gap-1 text-amber-400" aria-label="5 out of 5 stars">{[1,2,3,4,5].map((star) => <Star key={star} aria-hidden="true" className="h-5 w-5 fill-current" />)}</div>
            <blockquote className="mt-6 text-lg leading-8 text-slate-700 sm:text-[22px] sm:leading-9">“{testimonials[testimonial].quote}”</blockquote>
            <div className="mt-7 border-t border-slate-200 pt-6">
              <p className="text-lg font-bold text-slate-900">{testimonials[testimonial].name}</p>
              <p className="mt-1 text-base text-slate-500">{testimonials[testimonial].qualification}</p>
            </div>
            </ScrollReveal>
            <button type="button" onClick={() => changeTestimonial(-1)} aria-label="Previous testimonial" className="absolute left-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-md transition hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-14 sm:w-14"><ArrowLeft className="h-5 w-5" /></button>
            <button type="button" onClick={() => changeTestimonial(1)} aria-label="Next testimonial" className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-primary bg-white text-slate-600 shadow-md transition hover:bg-blue-50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-14 sm:w-14"><ArrowRight className="h-5 w-5" /></button>
            <div className="mt-5 flex justify-center gap-2" aria-label="Testimonial navigation">
              {testimonials.map((item, index) => (
                <button key={item.name} type="button" aria-label={`Go to testimonial ${index + 1}`} aria-current={testimonial === index ? "true" : undefined} onClick={() => setTestimonial(index)} className={`h-2 rounded-full transition-all ${testimonial === index ? "w-7 bg-primary" : "w-2 bg-slate-300 hover:bg-slate-400"}`} />
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
