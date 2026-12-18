"use client";

import Image from "next/image";
import { Check, Clock3, Eye, GraduationCap, Heart, ShieldCheck, Sparkles, UserRound, Zap } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function AboutPage() {
  const { t } = useLanguage();
  return (
    <div>
      <section className="w-full bg-light-blue">
        <ScrollReveal className="relative isolate grid w-full overflow-hidden bg-light-blue md:min-h-[clamp(320px,33vw,420px)] md:grid-cols-[0.88fr_1.12fr]">
          <div className="relative z-10 flex flex-col items-start justify-center px-5 pt-8 pb-5 sm:px-8 sm:pt-10 md:py-10 md:pl-12 lg:pl-20">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#D9EAFF] px-3 py-1 text-sm font-semibold text-primary">
              <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} />
              {t("About MKite")}
            </span>
            <h1 className="mt-4 text-[clamp(2.25rem,4.4vw,3.25rem)] leading-[1.02] font-extrabold tracking-[-0.04em] text-navy">
              {t("Healthcare,")}
              <br />
              {t("without the")} <span className="text-primary">{t("waiting.")}</span>
            </h1>
            <p className="mt-4 max-w-[500px] text-base leading-[1.55] text-slate-700 sm:text-lg">
              {t("MKite is making healthcare more accessible, efficient, and patient-centric with digital OPD booking and real-time queue tracking.")}
            </p>
            <a href="#mission" className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(23,104,239,0.22)] transition hover:bg-[#0757B7] sm:text-base">
              {t("Our Mission")} <span aria-hidden="true">→</span>
            </a>
          </div>
          <div className="relative min-h-[225px] sm:min-h-[285px] md:min-h-[clamp(320px,33vw,420px)]">
            <Image
              src="/about-clinic.png"
              alt="MKite OPD Care clinic building"
              fill
              unoptimized
              priority
              sizes="(max-width: 768px) 100vw, 56vw"
              className="object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden md:block"
              style={{ background: "linear-gradient(90deg, #EAF4FF 0%, rgba(234,244,255,0.72) 8%, rgba(234,244,255,0.24) 20%, transparent 34%)" }}
            />
          </div>
        </ScrollReveal>
      </section>
      <section className="mx-auto grid max-w-7xl items-stretch gap-7 px-4 py-8 sm:px-6 sm:py-10 md:grid-cols-2 md:gap-10 lg:px-8">
        <ScrollReveal className="relative aspect-[3/2] overflow-hidden rounded-2xl border border-blue-100 shadow-[0_10px_28px_rgba(15,60,120,0.1)]">
          <Image
            src="/doctors-team-cc0.jpg"
            alt="Three doctors discussing patient care"
            fill
            unoptimized
            priority
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover"
          />
        </ScrollReveal>
        <ScrollReveal className="flex flex-col justify-center py-5 md:py-8" delay={120}>
          <h2 className="text-[28px] leading-tight font-bold text-navy sm:text-[32px]">{t("Our Story")}</h2>
          <p className="mt-3 text-[15px] leading-[1.55] text-slate-700 sm:text-base">
            {t("MKite is transforming the way patients and doctors interact. Patients can book digital OPD tokens, track queues in real time, and wait comfortably—making clinic visits more convenient and reducing crowded waiting rooms.")}
          </p>
          <ul className="mt-4 space-y-2 text-sm font-medium text-slate-700 sm:text-[15px]">
            {["Innovation in healthcare", "A patient-centric approach", "Digital OPD booking and live queue tracking"].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={3} />
                <span>{t(item)}</span>
              </li>
            ))}
          </ul>
        </ScrollReveal>
      </section>
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:gap-8 lg:px-8 lg:py-16">
        {[
          {
            title: "Our Mission",
            text: "To make healthcare visits efficient, stress-free, and patient-centric. We empower patients with digital OPD tokens, real-time queue tracking, and the freedom to wait comfortably at home or nearby—eliminating the anxiety of crowded waiting rooms.",
            Icon: Zap,
            cardStyle: "border-[#C9DCFF] bg-[linear-gradient(135deg,#E5F0FF_0%,#DCEAFF_100%)]",
            iconStyle: "bg-primary",
          },
          {
            title: "Our Vision",
            text: "To become India's most trusted healthcare technology partner, transforming every clinic visit into a seamless experience. We envision a future where patients never have to endure long waits, and doctors can focus on care, not crowds.",
            Icon: Eye,
            cardStyle: "border-[#B8E9DB] bg-[linear-gradient(135deg,#DFF5F0_0%,#D4EFE8_100%)]",
            iconStyle: "bg-teal",
          },
        ].map(({ title, text, Icon, cardStyle, iconStyle }, index) => (
          <ScrollReveal key={title} className="h-full" delay={index * 140}>
            <article id={title === "Our Mission" ? "mission" : undefined} className={`min-h-[280px] rounded-2xl border p-7 shadow-[0_10px_28px_rgba(15,60,120,0.06)] transition-all hover:-translate-y-1 hover:shadow-[0_16px_35px_rgba(15,60,120,0.1)] sm:p-8 lg:p-9 ${cardStyle}`}>
              <div className="flex items-center gap-4">
                <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white ${iconStyle}`}>
                  <Icon className="h-7 w-7" strokeWidth={2.2} />
                </span>
                <h2 className="text-[26px] leading-tight font-bold text-slate-900 sm:text-[30px]">{t(title)}</h2>
              </div>
              <p className="mt-6 text-base leading-[1.58] text-slate-700 sm:text-[18px]">{t(text)}</p>
            </article>
          </ScrollReveal>
        ))}
      </section>
      <section className="bg-[linear-gradient(115deg,#0866D5_0%,#0B2F63_100%)] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <ScrollReveal>
          <h2 className="text-4xl font-bold">{t("Our Impact")}</h2>
          <p className="mt-4 text-xl text-blue-100">{t("Transforming healthcare, one appointment at a time")}</p>
          </ScrollReveal>
          <div className="mx-auto mt-12 grid max-w-[1024px] gap-8 sm:grid-cols-3">
            {[["100K+", "Patients Served"], ["45 Min", "Avg. Time Saved"], ["98%", "Satisfaction Rate"]].map(([value, label], index) => (
              <ScrollReveal key={label} delay={index * 120}>
                <div className="flex min-h-[146px] flex-col items-center justify-center rounded-[18px] border border-white/20 bg-white/10 px-6 py-6 text-center">
                  <p className="text-[48px] leading-none font-bold">{value}</p>
                  <p className="mt-2 text-base font-semibold text-blue-100">{t(label)}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8">
        <ScrollReveal className="text-center">
          <h2 className="text-[38px] leading-tight font-bold text-slate-900">{t("What We Offer")}</h2>
          <p className="mt-3 text-[20px] text-slate-600">{t("Comprehensive solutions for patients, doctors, and healthcare facilities")}</p>
        </ScrollReveal>
        <div className="mt-12 grid gap-7 md:grid-cols-2">
          {[
            {
              title: "For Patients",
              subtitle: "Experience healthcare without the wait",
              Icon: UserRound,
              iconStyle: "bg-[#EAF4FF] text-primary",
              items: ["Book OPD tokens online from anywhere, anytime", "Real-time queue tracking with live updates", "Estimated arrival time so you can plan your day", "Digital health records accessible on the go", "No more crowded waiting rooms"],
            },
            {
              title: "For Doctors & Clinics",
              subtitle: "Streamline your practice management",
              Icon: GraduationCap,
              iconStyle: "bg-[#DFF5F3] text-teal",
              items: ["Automated queue management system", "Real-time patient flow monitoring", "Reduced waiting room congestion", "Digital patient records and history", "Enhanced patient satisfaction and reviews"],
            },
          ].map(({ title, subtitle, Icon, iconStyle, items }, index) => (
            <ScrollReveal key={title} className="h-full" delay={index * 140}>
              <article className={`min-h-[330px] rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_10px_28px_rgba(15,60,120,0.06)] transition-all duration-300 ease-out hover:-translate-y-1 sm:p-7 ${index === 0 ? "hover:border-[#0866D5] hover:bg-[#F5F9FF] hover:shadow-[0_18px_32px_rgba(37,99,235,0.16)]" : "hover:border-[#16A6A1] hover:bg-[#F1FBFA] hover:shadow-[0_18px_32px_rgba(5,150,105,0.14)]"}`}>
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                  <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${iconStyle}`}>
                    <Icon className="h-6 w-6" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[clamp(1.125rem,4.5vw,1.5rem)] leading-tight font-bold text-slate-900">{t(title)}</h3>
                    <p className="mt-1 text-[16px] text-slate-500">{t(subtitle)}</p>
                  </div>
                </div>
                <ul className="mt-5 space-y-3 text-[16px] leading-6 text-slate-600">
                  {items.map((item) => (
                    <li key={item} className="flex items-start gap-4">
                      <Check aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-teal" strokeWidth={2.6} />
                      <span>{t(item)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </section>
      <section className="bg-[#f2f7ff] px-4 pt-16 pb-10 text-center sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-[1400px]">
          <ScrollReveal>
            <h2 className="text-[clamp(1.6rem,2vw,2.32rem)] leading-tight font-bold text-slate-900">{t("Our Core Values")}</h2>
            <p className="mt-4 text-[14px] text-slate-600 sm:text-[18px]">{t("Principles that guide everything we do")}</p>
          </ScrollReveal>
          <div className="mt-16 grid gap-10 sm:grid-cols-2 lg:mt-[78px] lg:grid-cols-4 lg:gap-6">
            {[
              { title: "Time Respect", text: "We value everyone's time—patients, doctors, and staff alike.", Icon: Clock3, iconStyle: "bg-[#EAF4FF] text-primary" },
              { title: "Security First", text: "Your health data is protected with industry-leading security measures.", Icon: ShieldCheck, iconStyle: "bg-[#DFF5F3] text-teal" },
              { title: "Innovation", text: "Constantly evolving to meet the changing needs of healthcare.", Icon: Sparkles, iconStyle: "bg-[#EAF4FF] text-primary" },
              { title: "Patient Care", text: "Every decision is made with patient well-being at the forefront.", Icon: Heart, iconStyle: "bg-[#DFF5F3] text-teal" },
            ].map(({ title, text, Icon, iconStyle }, index) => (
              <ScrollReveal key={title} delay={index * 120}>
                <article className="flex flex-col items-center">
                  <span className={`grid h-16 w-16 place-items-center rounded-2xl ${iconStyle}`}>
                    <Icon className="h-7 w-7" strokeWidth={2.2} />
                  </span>
                  <h3 className="mt-4 text-[20px] leading-tight font-bold text-slate-900">{t(title)}</h3>
                  <p className="mt-[10px] max-w-[280px] text-[14px] leading-[1.5] text-slate-600 sm:text-[16px]">{t(text)}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
