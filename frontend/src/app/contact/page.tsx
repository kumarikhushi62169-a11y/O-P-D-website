"use client";

import { Mail, MapPin, Clock3, MessageCircle, ShieldCheck, CircleCheck, UsersRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { brand } from "@/config/brand";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function ContactPage() {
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
      setSubmitError(error instanceof Error ? error.message : "Could not send your message.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="flex min-h-[360px] items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.12)_1px,transparent_0),linear-gradient(115deg,#2864f0_0%,#1d3f9f_100%)] bg-[size:32px_32px,auto] px-4 py-12 text-center text-white">
        <ScrollReveal className="mx-auto max-w-4xl">
          <p className="mb-8 inline-flex items-center gap-3 rounded-full bg-white/10 px-5 py-3 text-base font-semibold text-white">
            <MessageCircle className="h-5 w-5" />
            We&apos;re Here to Help
          </p>
          <h1 className="text-[clamp(2.25rem,9vw,4.75rem)] leading-[1.05] font-bold tracking-[-0.035em]">Get in Touch</h1>
          <p className="mx-auto mt-7 max-w-[820px] text-lg leading-[1.45] text-blue-50 sm:text-[26px]">
            Have questions, feedback, or need support? Our team is ready to assist you with any inquiries about MKite.
          </p>
        </ScrollReveal>
      </section>
      <section className="bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mt-10 grid max-w-[1090px] gap-6 md:grid-cols-3">
          {[
            { Icon: Mail, title: "Email Us", subtitle: "We'll respond within 24 hours", value: brand.supportEmail, iconStyle: "bg-[#3472f5]" },
            { Icon: MapPin, title: "Visit Us", subtitle: "Our office location", value: "Agra, Uttar Pradesh, India", iconStyle: "bg-[#08aa83]" },
            { Icon: Clock3, title: "Support Hours", subtitle: "We're here to help", value: "Mon - Sat: 9AM - 6PM IST", iconStyle: "bg-[#9333ea]" },
          ].map(({ Icon, title, subtitle, value, iconStyle }) => (
            <ScrollReveal key={title} className="h-full">
            <div className="h-full min-h-[205px] break-words rounded-[18px] border border-slate-200 bg-white p-5 text-left shadow-sm sm:p-6">
              <span className={`grid h-12 w-12 place-items-center rounded-xl text-white ${iconStyle}`}>
                <Icon className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-[19px] font-bold text-slate-900">{title}</h2>
              <p className="mt-2 text-[15px] text-slate-500">{subtitle}</p>
              <p className={`mt-3 break-words text-[17px] font-medium ${title === "Email Us" ? "text-[#2864f0]" : "text-slate-700"}`}>{value}</p>
            </div>
            </ScrollReveal>
          ))}
        </div>
        <div className="mx-auto mt-10 grid max-w-[1000px] gap-8 lg:grid-cols-[0.65fr_1fr] lg:gap-10">
          <ScrollReveal>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Send us a Message</h2>
            <p className="mt-3 text-slate-600">Fill out the form and our team will get back to you within 24 hours.</p>
            <div className="mt-8 space-y-5">
              {[
                { Icon: CircleCheck, title: "Quick Response", text: "We respond to all inquiries within 24 hours", iconStyle: "text-[#3472f5]", badgeStyle: "" },
                { Icon: ShieldCheck, title: "Secure & Private", text: "Your information is safe with us", iconStyle: "text-[#079b70]", badgeStyle: "bg-[#d1fae8]" },
                { Icon: UsersRound, title: "Expert Support", text: "Our experienced team is here to help", iconStyle: "text-[#3472f5]", badgeStyle: "bg-[#dceaff]" },
              ].map(({ Icon, title, text, iconStyle, badgeStyle }) => (
                <div key={title} className="flex items-center gap-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${badgeStyle}`}>
                    <Icon className={`h-5 w-5 ${iconStyle}`} />
                  </span>
                  <div><h3 className="font-bold text-slate-900">{title}</h3><p className="mt-1 text-sm text-slate-600">{text}</p></div>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-bold text-slate-900">Need Immediate Help?</h3><p className="mt-2 text-sm text-slate-600">For urgent matters, email us directly and we&apos;ll prioritize your request.</p><a href={`mailto:${brand.supportEmail}`} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary"><Mail className="h-4 w-4" />{brand.supportEmail}</a></div>
          </div>
          </ScrollReveal>
          <ScrollReveal>
          <form onSubmit={submitContact} className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 lg:p-9">
            <h2 className="text-xl font-bold text-slate-900">Contact Form</h2>
            <p className="text-sm text-slate-500">Please fill out all required fields marked with *</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Full Name *<input name="name" required placeholder="John Doe" className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
              <label className="text-sm font-semibold text-slate-700">Email Address *<input name="email" type="email" required placeholder="john@example.com" className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Phone Number (Optional)<input name="phone" type="tel" placeholder="9876543210" className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
              <label className="text-sm font-semibold text-slate-700">Category *<select name="category" required className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 bg-white px-3 font-normal"><option value="General Inquiry">💬 General Inquiry</option><option value="Support">🛟 Support</option><option value="Report a Bug">🐛 Report a Bug</option><option value="Feature Request">✨ Feature Request</option><option value="Complaint">⚠️ Complaint</option><option value="Other">📋 Other</option></select></label>
            </div>
            <label className="text-sm font-semibold text-slate-700">Subject *<input name="subject" required placeholder="What can we help you with?" className="mt-2 h-[50px] w-full rounded-lg border border-slate-200 px-3 font-normal" /></label>
            <label className="text-sm font-semibold text-slate-700">Message *<textarea name="message" required minLength={10} maxLength={2000} rows={6} placeholder="Tell us more about your inquiry... (minimum 10 characters)" className="mt-2 w-full rounded-lg border border-slate-200 p-3 font-normal" /></label>
            {submitError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}
            {submitted && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Thanks. Your message has been saved and our team will follow up.</p>}
            <button type="submit" disabled={submitting} className="h-12 rounded-lg bg-primary font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{submitting ? "Sending…" : "Send Message"}</button>
            <p className="text-xs text-slate-500">By submitting this form, you agree to our privacy policy. We&apos;ll only use your information to respond to your inquiry.</p>
          </form>
          </ScrollReveal>
        </div>
        </div>
      </section>
    </>
  );
}
