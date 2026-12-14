"use client";

import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function DoctorRegistrationPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submitRegistration(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    setSuccess("");
    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await apiRequest<{ profileStatus: string }>("/api/auth/register/doctor", {
        method: "POST",
        body: JSON.stringify({
          name: formData.get("name"),
          mobile: formData.get("mobile"),
          email: formData.get("email"),
          dob: formData.get("dob"),
          gender: formData.get("gender"),
          password: formData.get("password"),
        }),
      });
      setSuccess(response.message ?? "Registration received. Your doctor profile is pending completion.");
      form.reset();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not submit your registration.");
    }
  }

  return (
    <section className="bg-slate-50 px-4 py-12">
      <ScrollReveal className="mx-auto max-w-3xl">
      <form onSubmit={submitRegistration} className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div><p className="text-sm font-bold text-primary">STEP 1 OF 6</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Doctor Registration</h1></div>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-bold text-slate-900">Personal Information</legend>
          <label className="text-sm font-semibold text-slate-700">Full Name *<input required name="name" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Mobile Number *<input required name="mobile" type="tel" pattern="[0-9]{10}" autoComplete="tel" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Email *<input required name="email" type="email" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700">Date of Birth *<input required name="dob" type="date" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Gender<select required name="gender" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3"><option value="">Select</option><option>Female</option><option>Male</option><option>Other</option></select></label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Password *<input required name="password" type="password" minLength={8} maxLength={72} autoComplete="new-password" className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3" /></label>
        </fieldset>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
        <button type="submit" disabled={Boolean(success)} className="h-12 rounded-lg bg-primary font-semibold text-white disabled:opacity-60">{success ? "Registration Submitted" : "Continue Registration"}</button>
      </form>
      </ScrollReveal>
    </section>
  );
}
