import { Check, Clock3, Eye, GraduationCap, Heart, ShieldCheck, Sparkles, UserRound, Zap } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function AboutPage() {
  return (
    <div>
      <section className="flex min-h-[450px] items-center justify-center bg-[radial-gradient(circle_at_1px_1px,rgba(37,99,235,0.035)_1px,transparent_0),linear-gradient(120deg,#f8fbff_0%,#f4f8ff_100%)] bg-[size:22px_22px,auto] px-4 py-20 text-center sm:px-6">
        <ScrollReveal className="mx-auto max-w-6xl">
          <h1 className="text-[clamp(2.1rem,7vw,4.75rem)] leading-[1.02] font-bold tracking-[-0.035em] text-slate-900">
            Making Healthcare <span className="text-[#2864f0]">Accessible</span>
            <br />
            and <span className="text-[#2864f0]">Efficient</span>
          </h1>
          <p className="mx-auto mt-8 max-w-[980px] text-[clamp(1.05rem,1.45vw,1.7rem)] leading-[1.5] text-slate-600">MKite is revolutionizing the way patients and doctors interact, eliminating waiting room anxiety and bringing healthcare into the digital age.</p>
        </ScrollReveal>
      </section>
      <section className="mx-auto grid max-w-[1280px] gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-0">
        {[
          {
            title: "Our Mission",
            text: "To make healthcare visits efficient, stress-free, and patient-centric. We empower patients with digital OPD tokens, real-time queue tracking, and the freedom to wait comfortably at home or nearby—eliminating the anxiety of crowded waiting rooms.",
            Icon: Zap,
            cardStyle: "border-[#d7e4ff] bg-[linear-gradient(135deg,#f3f7ff_0%,#edf4ff_100%)]",
            iconStyle: "bg-[#2864f0]",
          },
          {
            title: "Our Vision",
            text: "To become India's most trusted healthcare technology partner, transforming every clinic visit into a seamless experience. We envision a future where patients never have to endure long waits, and doctors can focus on care, not crowds.",
            Icon: Eye,
            cardStyle: "border-[#c5f2e3] bg-[linear-gradient(135deg,#effcf7_0%,#e9fbf5_100%)]",
            iconStyle: "bg-[#079b70]",
          },
        ].map(({ title, text, Icon, cardStyle, iconStyle }, index) => (
          <ScrollReveal key={title} className="h-full" delay={index * 140}>
            <article className={`min-h-[308px] rounded-[20px] border p-7 sm:p-8 lg:p-10 ${cardStyle}`}>
              <div className="flex items-center gap-4">
                <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-white ${iconStyle}`}>
                  <Icon className="h-7 w-7" strokeWidth={2.2} />
                </span>
                <h2 className="text-[26px] leading-tight font-bold text-slate-900 sm:text-[30px]">{title}</h2>
              </div>
              <p className="mt-6 text-base leading-[1.58] text-slate-700 sm:text-[18px]">{text}</p>
            </article>
          </ScrollReveal>
        ))}
      </section>
      <section className="bg-[linear-gradient(115deg,#2448b7_0%,#203f9f_100%)] py-20 text-white">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
          <ScrollReveal>
            <h2 className="text-4xl font-bold">Our Impact</h2>
            <p className="mt-4 text-xl text-blue-100">Transforming healthcare, one appointment at a time</p>
          </ScrollReveal>
          <div className="mx-auto mt-12 grid max-w-[1024px] gap-8 sm:grid-cols-3">
            {[["100K+", "Patients Served"], ["45 Min", "Avg. Time Saved"], ["98%", "Satisfaction Rate"]].map(([value, label], index) => (
              <ScrollReveal key={label} delay={index * 120}>
                <div className="flex min-h-[146px] flex-col items-center justify-center rounded-[18px] border border-white/20 bg-white/10 px-6 py-6 text-center">
                  <p className="text-[48px] leading-none font-bold">{value}</p>
                  <p className="mt-2 text-base font-semibold text-blue-100">{label}</p>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[1200px] px-4 pt-10 pb-20 sm:px-6 lg:px-0">
        <ScrollReveal className="text-center">
          <h2 className="text-[38px] leading-tight font-bold text-slate-900">What We Offer</h2>
          <p className="mt-3 text-[20px] text-slate-600">Comprehensive solutions for patients, doctors, and healthcare facilities</p>
        </ScrollReveal>
        <div className="mt-12 grid gap-7 md:grid-cols-2">
          {[
            {
              title: "For Patients",
              subtitle: "Experience healthcare without the wait",
              Icon: UserRound,
              iconStyle: "bg-[#dceaff] text-[#2864f0]",
              items: ["Book OPD tokens online from anywhere, anytime", "Real-time queue tracking with live updates", "Estimated arrival time so you can plan your day", "Digital health records accessible on the go", "No more crowded waiting rooms"],
            },
            {
              title: "For Doctors & Clinics",
              subtitle: "Streamline your practice management",
              Icon: GraduationCap,
              iconStyle: "bg-[#d1fae8] text-[#079b70]",
              items: ["Automated queue management system", "Real-time patient flow monitoring", "Reduced waiting room congestion", "Digital patient records and history", "Enhanced patient satisfaction and reviews"],
            },
          ].map(({ title, subtitle, Icon, iconStyle, items }, index) => (
            <ScrollReveal key={title} className="h-full" delay={index * 140}>
              <article className={`min-h-[330px] rounded-[20px] border border-slate-300 bg-white p-5 shadow-none transition-all duration-300 ease-out hover:-translate-y-2 sm:p-7 ${index === 0 ? "hover:border-[#2864f0] hover:bg-[#f5f8ff] hover:shadow-[0_18px_32px_rgba(37,99,235,0.16)]" : "hover:border-[#079b70] hover:bg-[#f0fdf7] hover:shadow-[0_18px_32px_rgba(5,150,105,0.14)]"}`}>
                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                  <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${iconStyle}`}>
                    <Icon className="h-6 w-6" strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[clamp(1.125rem,4.5vw,1.5rem)] leading-tight font-bold text-slate-900">{title}</h3>
                    <p className="mt-1 text-[16px] text-slate-500">{subtitle}</p>
                  </div>
                </div>
                <ul className="mt-5 space-y-3 text-[16px] leading-6 text-slate-600">
                  {items.map((item) => (
                    <li key={item} className="flex items-start gap-4">
                      <Check aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-[#079b70]" strokeWidth={2.6} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </section>
      <section className="bg-slate-50 px-4 pt-20 pb-8 text-center sm:px-6 sm:pt-24 sm:pb-10">
        <div className="mx-auto max-w-[1400px]">
          <ScrollReveal>
            <h2 className="text-[clamp(1.6rem,2vw,2.32rem)] leading-tight font-bold text-slate-900">Our Core Values</h2>
            <p className="mt-4 text-[14px] text-slate-600 sm:text-[18px]">Principles that guide everything we do</p>
          </ScrollReveal>
          <div className="mt-16 grid gap-10 sm:grid-cols-2 lg:mt-[78px] lg:grid-cols-4 lg:gap-6">
            {[
              { title: "Time Respect", text: "We value everyone's time—patients, doctors, and staff alike.", Icon: Clock3, iconStyle: "bg-[#dceaff] text-[#2864f0]" },
              { title: "Security First", text: "Your health data is protected with industry-leading security measures.", Icon: ShieldCheck, iconStyle: "bg-[#d1fae8] text-[#079b70]" },
              { title: "Innovation", text: "Constantly evolving to meet the changing needs of healthcare.", Icon: Sparkles, iconStyle: "bg-[#f3e8ff] text-[#9333ea]" },
              { title: "Patient Care", text: "Every decision is made with patient well-being at the forefront.", Icon: Heart, iconStyle: "bg-[#ffe4e6] text-[#e11d48]" },
            ].map(({ title, text, Icon, iconStyle }, index) => (
              <ScrollReveal key={title} delay={index * 120}>
                <article className="flex flex-col items-center">
                  <span className={`grid h-16 w-16 place-items-center rounded-2xl ${iconStyle}`}>
                    <Icon className="h-7 w-7" strokeWidth={2.2} />
                  </span>
                  <h3 className="mt-4 text-[20px] leading-tight font-bold text-slate-900">{title}</h3>
                  <p className="mt-[10px] max-w-[280px] text-[14px] leading-[1.5] text-slate-600 sm:text-[16px]">{text}</p>
                </article>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
