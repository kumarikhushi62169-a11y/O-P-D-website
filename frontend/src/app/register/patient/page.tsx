"use client";

import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";

function isValidDateOfBirthOrAge(value: string): boolean {
  if (!value) return true;
  if (/^\d{1,3}$/.test(value)) return Number(value) <= 130;

  const dayFirstDate = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const parts = dayFirstDate
    ? { year: Number(dayFirstDate[3]), month: Number(dayFirstDate[2]), day: Number(dayFirstDate[1]) }
    : isoDate
      ? { year: Number(isoDate[1]), month: Number(isoDate[2]), day: Number(isoDate[3]) }
      : undefined;

  if (!parts) return false;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  return date.getUTCFullYear() === parts.year
    && date.getUTCMonth() === parts.month - 1
    && date.getUTCDate() === parts.day;
}

export default function PatientRegistrationPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submitRegistration(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    setSuccess("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const dateOfBirthOrAge = String(formData.get("dob") ?? "").trim();

    if (!isValidDateOfBirthOrAge(dateOfBirthOrAge)) {
      setError("Date of Birth or Age: Enter a valid date as DD/MM/YYYY or an age from 0 to 130.");
      const dateField = form.elements.namedItem("dob");
      if (dateField instanceof HTMLInputElement) dateField.focus();
      return;
    }

    try {
      const response = await apiRequest<{ user: { name: string } }>("/api/auth/register/patient", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          mobile: formData.get("mobile"),
          email: formData.get("email"),
          dob: dateOfBirthOrAge,
          gender: formData.get("gender"),
          password: formData.get("password"),
          privacyConsent: formData.get("privacyConsent") === "true",
        }),
      });
      setSuccess(`Account created for ${response.data.user.name}. You can now sign in.`);
      form.reset();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create your account.");
    }
  }

  return (
    <section className="bg-slate-50 px-4 py-12">
      <ScrollReveal className="mx-auto max-w-2xl">
      <form onSubmit={submitRegistration} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h1 className="text-2xl font-bold text-slate-900">Patient Registration</h1>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-slate-700">Full Name *<input required name="name" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Mobile Number *<input required name="mobile" type="tel" pattern="[0-9]{10}" autoComplete="tel" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Email<input name="email" type="email" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Date of Birth or Age<input name="dob" autoComplete="bday" inputMode="numeric" placeholder="DD/MM/YYYY" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Gender<select name="gender" required className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3"><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option></select></label>
          <label className="text-sm font-semibold text-slate-700">Password *<input required name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
        </div>
        <label className="flex items-start gap-2 text-sm text-slate-600"><input required name="privacyConsent" value="true" type="checkbox" className="mt-1 shrink-0" /> I consent to processing of my registration information.</label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
        <button type="submit" disabled={Boolean(success)} className="h-12 rounded-lg bg-primary font-semibold text-white disabled:opacity-60">Create Account</button>
      </form>
      </ScrollReveal>
    </section>
  );
}
