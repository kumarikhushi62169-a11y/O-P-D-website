"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, ClipboardCheck, Clock3, Eye, MapPin, Search, ShieldCheck, Star, UsersRound, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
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
];

type DoctorSuggestion = {
  id: string;
  name: string;
  specialty: string;
  clinic: string;
};

export default function Home() {
  const router = useRouter();
  const [testimonial, setTestimonial] = useState(0);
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
      <section className="home-responsive-page relative min-h-[640px] w-full min-w-0 bg-[radial-gradient(circle_at_center,#dfefff_0%,#f4f8ff_42%,#eef5ff_100%)] pb-10 lg:min-h-[620px]">
        <div className="mx-auto w-full max-w-7xl min-w-0 px-4 text-center sm:px-6 lg:px-8">
          <ScrollReveal className="pt-7 sm:pt-16 lg:pt-[68px]">
            <h1 className="text-[clamp(1.8rem,6vw,4rem)] leading-[1.05] font-bold tracking-[-0.045em] text-slate-950">Find Your <span className="text-[#1f67f1]">Doctor</span></h1>
            <p className="mx-auto mt-5 max-w-3xl text-base leading-[1.5] text-slate-600 sm:mt-7 sm:text-[21px]">Book virtual tokens instantly. Skip the waiting room and track your position in real-time.</p>
          </ScrollReveal>
          <div className="relative mx-auto mt-7 w-full max-w-[1064px] min-w-0 sm:mt-10 lg:mt-[52px]">
          <ScrollReveal className="w-full min-w-0" delay={120}>
          <form onSubmit={submitDoctorSearch} className="grid min-h-[80px] w-full min-w-0 grid-cols-1 overflow-hidden rounded-[20px] border border-blue-500 bg-white p-2 shadow-[0_14px_35px_rgba(37,99,235,0.10)] transition-colors hover:border-blue-700 focus-within:border-blue-700 sm:grid-cols-[minmax(150px,177px)_minmax(0,1fr)] md:grid-cols-[177px_minmax(0,1fr)_211px] md:p-0">
            <label className="flex min-h-[52px] min-w-0 items-center gap-2 rounded-t-[14px] border-b border-slate-200 bg-blue-50 px-3 sm:rounded-t-none sm:px-5 md:h-full md:rounded-l-[19px] md:border-b-0 md:border-r md:px-7">
              <MapPin className="h-6 w-6 text-[#2572f4]" />
              <span className="sr-only">Select city</span>
              <select name="city" aria-label="Select city" value={city} onChange={(event) => setCity(event.target.value)} className="w-full min-w-0 appearance-auto bg-transparent text-base font-bold text-[#1d66ed] outline-none sm:text-lg md:text-[20px]">
                <option value="">All cities</option>
                <option value="Agra">Agra</option>
                {cities.filter((item) => item !== "Agra").map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="relative z-20 flex min-h-[60px] min-w-0 items-center gap-3 px-3 sm:px-5 md:h-full md:px-6">
              <Search className="h-7 w-7 text-[#93a9cc]" />
              <span className="sr-only">Search doctors</span>
              <input name="q" value={query} onChange={(event) => updateSearchQuery(event.target.value)} aria-label="Search doctors" autoComplete="off" className="w-full min-w-0 text-base text-slate-700 outline-none placeholder:text-[#7183a2] sm:text-lg md:text-[20px]" placeholder="Search by doctor name, clinic, or specialty..." />
            </label>
            <button className="flex min-h-[50px] min-w-0 items-center justify-center gap-3 rounded-lg bg-[#1768ef] px-4 text-base font-bold text-white transition-colors hover:bg-blue-700 focus-visible:bg-blue-700 sm:col-span-2 md:col-span-1 md:h-full md:rounded-r-[19px] md:rounded-l-none md:text-[20px]" type="submit">Search <Search className="h-5 w-5 md:h-6 md:w-6" /></button>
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
          <p className="mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[15px] font-medium text-slate-600 sm:mt-8 sm:text-[17px]"><span className="text-[#1d66ed]">Instant booking</span><span className="text-slate-400">•</span><span className="text-[#1d66ed]">Live tracking</span></p>
          <ScrollReveal className="relative z-10 mx-auto mt-8 grid w-full min-w-0 max-w-[1024px] grid-cols-1 rounded-2xl border border-slate-200 bg-[linear-gradient(110deg,#f6f8ff_0%,#ffffff_52%,#f2fbf7_100%)] shadow-[0_12px_28px_rgba(15,23,42,0.10)] sm:mt-14 md:mt-[71px] md:min-h-[156px] md:grid-cols-3">
            {[
              [UsersRound, "Trusted by", "97,000+", "Happy Patients", "bg-[#d8f2ec]", "text-[#159b80]"],
              [Clock3, "Time Saved", "45+ Min", "Per Visit", "bg-[#dce7ff]", "text-[#1d66ed]"],
              [ShieldCheck, "Security", "100%", "Secure Payments", "bg-[#dfe9ff]", "text-[#1d66ed]"],
            ].map(([Icon, kicker, value, label, iconBg, iconColor]) => (
              <div key={String(label)} className={`group/stat relative z-0 flex min-w-0 items-center justify-center gap-3 border-b border-slate-200 px-3 py-5 transition-transform duration-300 ease-out hover:z-10 hover:scale-[1.04] last:border-b-0 md:border-b-0 md:px-2 md:py-7 lg:gap-4 lg:px-6 ${String(label) === "Per Visit" ? "md:translate-y-[3px]" : ""}`}>
                <span className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl md:h-14 md:w-14 lg:h-16 lg:w-16 ${String(iconBg)}`}><Icon className={`h-6 w-6 lg:h-8 lg:w-8 ${String(iconColor)} stroke-[2.5]`} />{String(label) === "Per Visit" && <Zap aria-hidden="true" className="absolute -right-0.5 top-0.5 h-3.5 w-3.5 fill-amber-400 text-amber-500" />}</span>
                <div className="min-w-0 text-left"><p className="text-[11px] font-bold tracking-[0.08em] text-slate-500 sm:text-xs">{String(kicker)}</p><p className={`mt-1 text-2xl leading-none font-bold lg:text-[31px] ${String(kicker) === "Trusted by" ? "text-[#0e9d7c]" : "text-[#1768ef]"}`}>{String(value)}</p><p className="mt-2 text-xs text-slate-600">{String(label)}</p></div>
                {String(label) !== "Secure Payments" && <span aria-hidden="true" className="absolute bottom-1/2 right-0 hidden h-20 w-px translate-y-1/2 bg-slate-200 md:block" />}
              </div>
            ))}
          </ScrollReveal>
        </div>
      </section>

      <section className="bg-slate-50 pt-14 pb-16 sm:pt-16 sm:pb-20 lg:pt-20">
        <div className="mx-auto max-w-[1103px] px-4 sm:px-6 lg:px-0">
          <ScrollReveal className="mx-auto max-w-2xl text-center">
            <h2 className="text-[clamp(1.75rem,5vw,2.375rem)] leading-tight font-bold text-slate-900">How It Works</h2>
            <p className="mt-4 text-base text-slate-600 sm:text-xl">Get your virtual token in 3 simple steps</p>
          </ScrollReveal>
          <div className="mt-10 grid items-start gap-5 sm:mt-12 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Search Doctor", "Find your doctor by name, specialty, or clinic location using our smart search."],
              ["Book Token", "Get your digital OPD token instantly. No phone calls, no physical queues."],
              ["Track & Visit", "Monitor live queue status and visit the clinic only when it's your turn."],
            ].map(([title, text], index) => (
              <ScrollReveal key={String(title)} className={`h-full ${index === 2 ? "sm:col-span-2 lg:col-span-1" : ""}`} delay={index * 120}>
              <div className={`group relative cursor-pointer overflow-hidden rounded-2xl border px-[25px] pb-[26px] pt-[38px] shadow-sm transition-all duration-300 ease-out hover:-translate-y-2 hover:shadow-[0_18px_35px_rgba(15,23,42,0.12)] ${
                index === 0
                  ? "h-[433px] border-[#bfd0ff] bg-[linear-gradient(145deg,#f1f5ff_0%,#f8faff_55%,#ffffff_100%)] hover:border-[#1768ef] hover:bg-[linear-gradient(145deg,#eaf1ff_0%,#f5f8ff_55%,#ffffff_100%)]"
                  : index === 1
                    ? "h-[340px] border-[#61dec1] bg-[linear-gradient(145deg,#effaf7_0%,#f7fcfb_55%,#ffffff_100%)] hover:border-[#08aa83] hover:bg-[linear-gradient(145deg,#e8f8f3_0%,#f4fcf9_55%,#ffffff_100%)]"
                    : "h-[310px] border-[#d7cff9] bg-[linear-gradient(145deg,#f5f1ff_0%,#faf8ff_55%,#ffffff_100%)] hover:border-[#7051d8] hover:bg-[linear-gradient(145deg,#eee8ff_0%,#f7f4ff_55%,#ffffff_100%)]"
              }`}>
                <span className={`absolute left-4 top-0 grid h-[30px] w-[45px] place-items-center rounded-b-xl text-[17px] font-bold text-white shadow-[0_8px_14px_rgba(15,23,42,0.12)] ${
                  index === 0 ? "bg-[#2864dc]" : index === 1 ? "bg-[#08aa83]" : "bg-[#7150d9]"
                }`}>{index + 1}</span>
                {index === 0 && (
                  <div className="grid h-[270px] place-items-center overflow-hidden">
                    <div className="relative h-[270px] w-[126px] scale-[0.8] rounded-[20px] border-[6px] border-[#213867] bg-white shadow-[0_7px_14px_rgba(15,23,42,0.10)]">
                      <div className="absolute left-1/2 top-[-2px] h-5 w-14 -translate-x-1/2 rounded-b-xl bg-white" />
                      <div className="mx-2 mt-3 h-[37px] rounded-lg bg-[#1768ef] text-center text-[10px] font-bold leading-[37px] text-white">MKite</div>
                      <div className="mx-3 mt-3 h-2.5 w-2.5 rounded-full border-2 border-slate-300" />
                      <div className="mx-3 mt-9 h-2.5 w-[82px] rounded-full bg-[#91aff7]" />
                      <div className="mx-3 mt-3 h-2.5 w-[50px] rounded-full bg-[#91aff7]" />
                      <div className="mx-3 mt-7 h-2.5 w-[82px] rounded-full bg-[#74dfba]" />
                      <div className="mx-3 mt-3 h-2.5 w-[50px] rounded-full bg-[#74dfba]" />
                      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-3"><span className="h-3 w-3 rounded-full bg-[#1768ef]" /><span className="h-3 w-3 rounded-full bg-slate-200" /><span className="h-3 w-3 rounded-full bg-slate-200" /></div>
                    </div>
                  </div>
                )}
                {index === 1 && (
                  <div className="grid h-[155px] place-items-center">
                    <div className="mx-auto grid h-[138px] w-[138px] place-items-center rounded-full bg-[#dceaff]">
                    <div className="scale-[0.8]">
                    <div className="w-[110px] overflow-hidden rounded-xl border border-slate-100 bg-white shadow-[0_12px_28px_rgba(15,23,42,0.12)]">
                      <div className="flex h-[38px] items-center justify-center bg-[#1768ef] text-[11px] font-bold text-white">February</div>
                      <div className="grid grid-cols-3 gap-2 px-3 py-3">
                        {["15","16","17"].map((day) => <span key={day} className={`grid h-6 place-items-center rounded text-[9px] font-bold ${day === "16" ? "bg-[#16b79b] text-white" : "bg-slate-100 text-slate-600"}`}>{day}</span>)}
                      </div>
                      </div>
                      <div className="border-t border-slate-100 px-3 py-2 text-[7px] leading-4 text-slate-600"><p>● 10:00 AM - Dr. Smith</p><p>● 02:30 PM - Dr. Jones</p></div>
                    </div>
                      </div>
                  </div>
                )}
                {index === 2 && (
                  <div className="grid h-[88px] place-items-center">
                      <div className="scale-[0.8]">
                      <div className="flex items-center justify-center gap-3">
                        {["#78acf8","#f59d98","#66dcae","#f0a13b"].map((color) => (
                          <span key={color} className="flex flex-col items-center gap-1">
                            <span className="h-6 w-6 rounded-full opacity-25" style={{ backgroundColor: color }} />
                            <span className="h-6 w-[18px] rounded-[3px]" style={{ backgroundColor: color }} />
                          </span>
                        ))}
                      </div>
                      <div className="mt-5 flex justify-center"><span className="rounded-full bg-[#1768ef] px-4 py-2 text-[11px] font-bold text-white">Queue: 4</span></div>
                    </div>
                  </div>
                )}
                <h3 className={`absolute left-[25px] flex items-center gap-[10px] text-[18px] font-bold text-slate-900 ${
                  index === 0 ? "bottom-[105px]" : index === 1 ? "bottom-[83px]" : "bottom-[88px] sm:bottom-[68px] lg:bottom-[76px]"
                }`}>
                  {index === 0 ? <Search className="h-5 w-5 text-[#1768ef]" /> : index === 1 ? <ClipboardCheck className="h-5 w-5 text-[#08aa83]" /> : <Eye className="h-5 w-5 text-[#7051d8]" />}
                  {String(title)}
                </h3>
                <p className="absolute bottom-4 left-[25px] right-[25px] text-[14px] leading-[1.55] text-slate-600 sm:bottom-8 lg:bottom-6">{String(text)}</p>
              </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      <section className="my-7">
        <ScrollReveal className="w-full">
        <div className="relative flex min-h-[420px] w-full flex-col items-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_45%,#294db0_0%,#203f98_55%,#1d398d_100%)] px-5 pt-16 text-center text-white sm:min-h-[483px] sm:pt-[82px]">
          <div aria-hidden="true" className="absolute left-1/2 top-[82px] -translate-x-1/2 text-blue-400 drop-shadow-lg max-sm:top-14">
            <ShieldCheck className="h-[70px] w-[70px] fill-[#3479ed] stroke-blue-200 stroke-[2.4] max-sm:h-14 max-sm:w-14" />
          </div>
          <div aria-hidden="true" className="absolute left-[4%] top-[188px] hidden text-blue-400 opacity-90 sm:block">
            <ShieldCheck className="h-[98px] w-[98px] fill-[#3479ed] stroke-blue-200 stroke-[2.4] max-sm:h-14 max-sm:w-14" />
          </div>
          <div aria-hidden="true" className="absolute right-[4%] top-[188px] hidden text-blue-400 opacity-90 sm:block">
            <ShieldCheck className="h-[98px] w-[98px] fill-[#3479ed] stroke-blue-200 stroke-[2.4] max-sm:h-14 max-sm:w-14" />
          </div>
          <h2 className="relative mt-[74px] text-3xl leading-tight font-bold tracking-tight sm:mt-[104px] sm:text-[45px]">Are you a Doctor?</h2>
          <p className="relative mt-4 max-w-[760px] text-[19px] leading-[1.4] text-blue-100 max-sm:mt-3 max-sm:text-sm">Join hundreds of doctors using MKite to streamline their OPD and<br className="max-sm:hidden" /> improve patient experience.</p>
          <Link href="/register/doctor" className="relative mt-7 flex min-h-12 min-w-0 items-center justify-center gap-4 rounded-[15px] bg-white px-7 text-sm font-bold text-[#2145a0] shadow-sm transition hover:bg-blue-50 sm:mt-[38px] sm:h-[66px] sm:min-w-[272px] sm:text-[18px]">
            Register Your Clinic <ArrowRight className="h-5 w-5" />
          </Link>
        </div>
        </ScrollReveal>
      </section>

      <section className="bg-slate-50 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center">
            <p className="text-sm font-semibold text-primary">Testimonials</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">What Doctors Say</h2>
            <p className="mt-3 text-slate-600">See why doctors trust MKite to manage their OPD and serve patients better.</p>
          </ScrollReveal>
          <ScrollReveal className="relative mt-8 rounded-2xl border border-slate-200 bg-white px-12 py-8 text-center shadow-sm sm:p-8">
            <div className="flex justify-center gap-1 text-amber-400">{[1,2,3,4,5].map((star) => <Star key={star} className="h-5 w-5 fill-current" />)}</div>
            <blockquote className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-700">“{testimonials[testimonial].quote}”</blockquote>
            <p className="mt-6 font-bold text-slate-900">{testimonials[testimonial].name}</p>
            <p className="mt-1 text-sm text-slate-500">{testimonials[testimonial].qualification}</p>
            <button type="button" onClick={() => changeTestimonial(-1)} aria-label="Previous testimonial" className="absolute left-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-500"><ArrowLeft className="h-4 w-4" /></button>
            <button type="button" onClick={() => changeTestimonial(1)} aria-label="Next testimonial" className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-500"><ArrowRight className="h-4 w-4" /></button>
            <div className="mt-6 flex justify-center gap-2" aria-label="Testimonial navigation">
              {testimonials.map((item, index) => (
                <button key={item.name} type="button" aria-label={`Go to testimonial ${index + 1}`} onClick={() => setTestimonial(index)} className={`h-2 rounded-full ${testimonial === index ? "w-6 bg-primary" : "w-2 bg-slate-300"}`} />
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
