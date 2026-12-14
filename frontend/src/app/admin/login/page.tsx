"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function AdminLoginPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submitLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setSubmitting(true);
    setError("");

    try {
      const { data } = await apiRequest<{ user: { name: string; role: string } }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identity: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      if (data.user.role !== "admin") {
        setError("This account does not have administrator access.");
        return;
      }

      router.replace("/admin/inquiries");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-[calc(100vh-70px)] place-items-center bg-slate-50 px-4 py-12">
      <ScrollReveal className="w-full max-w-md">
      <form onSubmit={submitLogin} className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-9">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-primary">
          <LockKeyhole className="h-6 w-6" />
        </span>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.12em] text-primary">MKite Admin</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Sign in to your inbox</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Use the administrator account configured on the backend. Admin accounts cannot be created through public registration.</p>

        <label className="mt-6 block text-sm font-semibold text-slate-700">
          Admin email
          <input name="email" type="email" required autoComplete="username" className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-primary" />
        </label>
        <label className="mt-4 block text-sm font-semibold text-slate-700">
          Password
          <input name="password" type="password" required minLength={12} maxLength={72} autoComplete="current-password" className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-primary" />
        </label>

        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={submitting} className="mt-6 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
          {submitting ? "Signing in…" : "Sign in securely"}
        </button>
      </form>
      </ScrollReveal>
    </main>
  );
}
