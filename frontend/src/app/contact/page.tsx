"use client";

import { Mail, MapPin, Clock3, MessageCircle, ShieldCheck, CircleCheck, UsersRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { brand } from "@/config/brand";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function ContactPage() {
  const { t } = useLanguage();
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function submitContact(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setSubmitting(true);
    setSubmitError("");
    setSubmitted(false);

    try {
      await apiRequest<{ submitted: boolean }>("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          phone: formData.get("phone"),
          category: formData.get("category"),
          subject: formData.get("subject"),
          message: formData.get("message"),
        }),
      });
      form.reset();
      setSubmitted(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? t(error.message) : t("Could not send your message."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="w-full bg-light-blue">
        <ScrollReveal className="relative isolate grid w-full overflow-hidden bg-light-blue md:min-h-[340px] md:grid-cols-[0.9fr_1.1fr]">
          <div className="relative z-10 flex flex-col items-start justify-center px-5 pt-8 pb-6 sm:px-8 sm:pt-10 sm:pb-7 md:py-8 md:pl-14 lg:pl-24">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-base font-semibold text-primary shadow-sm">
              <MessageCircle className="h-4 w-4" />
              {t("We're Here to Help")}
            </p>
            <h1 className="mt-4 text-[clamp(2.25rem,4.2vw,3.75rem)] leading-[1.04] font-extrabold tracking-[-0.04em] text-navy">{t("Get in Touch")}</h1>
            <p className="mt-3 max-w-[500px] text-base leading-relaxed text-slate-600 sm:text-xl">
              {t("Have questions, feedback, or need support? Our team is ready to assist you with any inquiries about MKite.")}
            </p>
          </div>
          <div className="relative min-h-[210px] sm:min-h-[260px] md:min-h-[340px]">
            <Image
              src="/contact-hero.png"
              alt="Hands holding a medical cross, surrounded by healthcare symbols"
              fill
              unoptimized
              priority
              sizes="(max-width: 768px) 100vw, 55vw"
              className="object-cover object-center"
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-white/20" />
          </div>
        </ScrollReveal>
      </section>
      <section className="bg-background py-8 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mt-10 grid max-w-[1090px] gap-6 md:grid-cols-3">
          {[
            { Icon: Mail, title: "Email Us", subtitle: "We'll respond within 24 hours", value: brand.supportEmail, iconStyle: "bg-primary" },
            { Icon: MapPin, title: "Visit Us", subtitle: "Our office location", value: "Agra, Uttar Pradesh, India", iconStyle: "bg-teal" },
            { Icon: Clock3, title: "Support Hours", subtitle: "We're here to help", value: "Mon - Sat: 9AM - 6PM IST", iconStyle: "bg-teal" },
          ].map(({ Icon, title, subtitle, value, iconStyle }) => (
            <ScrollReveal key={title} className="h-full">
            <div className="h-full min-h-[205px] break-words rounded-2xl border border-blue-100 bg-white p-5 text-left shadow-[0_10px_28px_rgba(15,60,120,0.06)] transition-all hover:-translate-y-1 hover:shadow-[0_16px_35px_rgba(15,60,120,0.1)] sm:p-6">
              <span className={`grid h-12 w-12 place-items-center rounded-xl text-white ${iconStyle}`}>
                <Icon className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-[19px] font-bold text-slate-900">{t(title)}</h2>
              <p className="mt-2 text-[15px] text-slate-500">{t(subtitle)}</p>
              <p className={`mt-3 break-words text-[17px] font-medium ${title === "Email Us" ? "text-primary" : "text-slate-700"}`}>{value}</p>
            </div>
            </ScrollReveal>
          ))}
        </div>
        <div className="mx-auto mt-10 grid max-w-[1000px] gap-8 lg:grid-cols-[0.65fr_1fr] lg:gap-10">
          <ScrollReveal>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{t("Send us a Message")}</h2>
            <p className="mt-3 text-slate-600">{t("Fill out the form and our team will get back to you within 24 hours.")}</p>
            <div className="mt-8 space-y-5">
              {[
                { Icon: CircleCheck, title: "Quick Response", text: "We respond to all inquiries within 24 hours", iconStyle: "text-primary", badgeStyle: "" },
                { Icon: ShieldCheck, title: "Secure & Private", text: "Your information is safe with us", iconStyle: "text-teal", badgeStyle: "bg-[#DFF5F3]" },
                { Icon: UsersRound, title: "Expert Support", text: "Our experienced team is here to help", iconStyle: "text-primary", badgeStyle: "bg-[#EAF4FF]" },
              ].map(({ Icon, title, text, iconStyle, badgeStyle }) => (
                <div key={title} className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${badgeStyle}`}>
                    <Icon className={`h-5 w-5 ${iconStyle}`} />
                  </span>
                  <div><h3 className="font-bold text-slate-900">{t(title)}</h3><p className="mt-1 text-sm text-slate-600">{t(text)}</p></div>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_8px_24px_rgba(15,60,120,0.05)]"><h3 className="font-bold text-slate-900">{t("Need Immediate Help?")}</h3><p className="mt-2 text-sm text-slate-600">{t("For urgent matters, email us directly and we'll prioritize your request.")}</p><a href={`mailto:${brand.supportEmail}`} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary"><Mail className="h-4 w-4" />{brand.supportEmail}</a></div>
          </div>
          </ScrollReveal>
          <ScrollReveal>
          <form onSubmit={submitContact} className="grid min-w-0 gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_12px_35px_rgba(15,60,120,0.08)] sm:p-7 lg:p-9">
            <h2 className="text-xl font-bold text-slate-900">{t("Contact Form")}</h2>
            <p className="text-sm text-slate-500">{t("Please fill out all required fields marked with *")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">{t("Full Name *")}<input name="name" required placeholder={t("John Doe")} className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
              <label className="text-sm font-semibold text-slate-700">{t("Email Address *")}<input name="email" type="email" required placeholder="john@example.com" className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">{t("Phone Number (Optional)")}<input name="phone" type="tel" placeholder="9876543210" className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
              <label className="text-sm font-semibold text-slate-700">{t("Category *")}<select name="category" required className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 bg-white px-3 font-normal"><option value="General Inquiry">💬 {t("General Inquiry")}</option><option value="Support">🛟 {t("Support")}</option><option value="Report a Bug">🐛 {t("Report a Bug")}</option><option value="Feature Request">✨ {t("Feature Request")}</option><option value="Complaint">⚠️ {t("Complaint")}</option><option value="Other">📋 {t("Other")}</option></select></label>
            </div>
            <label className="text-sm font-semibold text-slate-700">{t("Subject *")}<input name="subject" required placeholder={t("What can we help you with?")} className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
            <label className="text-sm font-semibold text-slate-700">{t("Message *")}<textarea name="message" required minLength={10} maxLength={2000} rows={6} placeholder={t("Tell us more about your inquiry... (minimum 10 characters)")} className="mt-2 w-full rounded-lg border border-slate-200 p-3 font-normal" /></label>
            {submitError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
            {submitted && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{t("Thanks. Your message has been saved and our team will follow up.")}</p>}
            <button type="submit" disabled={submitting} className="h-12 rounded-lg bg-primary font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{submitting ? t("Sending…") : t("Send Message")}</button>
            <p className="text-xs text-slate-500">{t("By submitting this form, you agree to our privacy policy. We'll only use your information to respond to your inquiry.")}</p>
          </form>
          </ScrollReveal>
        </div>
        </div>
      </section>
    </>
  );
}
