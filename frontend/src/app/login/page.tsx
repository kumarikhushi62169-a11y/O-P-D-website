"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submitLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    setSuccess("");
    const formData = new FormData(event.currentTarget);

    try {
      const response = await apiRequest<{ user: { name: string } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identity: formData.get("identity"),
          password: formData.get("password"),
        }),
      });
      setSuccess(`Signed in as ${response.data.user.name}.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign in.");
    }
  }

  return (
    <section className="grid min-h-[calc(100vh-8rem)] place-items-center bg-slate-50 px-4 py-12">
      <ScrollReveal className="w-full max-w-md">
      <form onSubmit={submitLogin} className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h1 className="text-2xl font-bold text-slate-900">Login</h1>
        <p className="mt-2 text-sm text-slate-500">Sign in with your registered email or mobile number.</p>
        <label className="mt-6 block text-sm font-semibold text-slate-700">Mobile or Email<input name="identity" required className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-primary" /></label>
        <label className="mt-4 block text-sm font-semibold text-slate-700">Password<input name="password" type="password" required minLength={8} maxLength={72} autoComplete="current-password" className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-primary" /></label>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {success && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{success}</p>}
        <button type="submit" className="mt-6 h-12 w-full rounded-lg bg-primary font-semibold text-white">Login</button>
        <p className="mt-5 text-center text-sm text-slate-600">New patient? <Link href="/register/patient" className="font-semibold text-primary">Register</Link></p>
      </form>
      </ScrollReveal>
    </section>
  );
}
