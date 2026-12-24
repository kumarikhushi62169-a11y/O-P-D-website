"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

export default function AdminLoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submitLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const { data } = await apiRequest<{ user: { role: string } }>("/api/auth/admin/login", {
        method: "POST",
        body: JSON.stringify({
          email,
          password,
        }),
      });

      if (data.user.role !== "admin") {
        setError(t("This account does not have administrator access."));
        return;
      }

      router.replace("/admin/dashboard");
    } catch (requestError) {
      console.error("Login error:", requestError);
      const message = requestError instanceof Error ? requestError.message : "Could not sign in.";
      
      if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
        setError(t("Cannot connect to the OPD backend. Please check if the backend service is running."));
      } else if (message === "API endpoint not found." || message.includes("404")) {
        setError(t("Admin login API endpoint not found. Please deploy the latest backend code."));
      } else if (message.includes("401") || message.includes("incorrect")) {
        setError(t("The email or password is incorrect."));
      } else {
        setError(t("Login failed: ") + message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative isolate grid min-h-[calc(100vh-70px)] place-items-center overflow-hidden bg-[linear-gradient(145deg,#edf5ff_0%,#f8fbff_48%,#e8f4ff_100%)] px-4 py-12 sm:py-16">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-28 bottom-0 h-96 w-96 rounded-full bg-cyan-100/50 blur-3xl" />
      <section className="relative z-10 w-full max-w-md overflow-hidden rounded-[1.75rem] border border-white/80 bg-white px-6 py-[26px] shadow-[0_28px_80px_rgba(15,60,120,0.16)] ring-1 ring-blue-100/70 sm:px-9 sm:py-[38px]">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal via-primary to-blue-300" />
        <div className="mb-7 flex items-center gap-3.5">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-sky-100 text-primary shadow-sm"><LockKeyhole className="h-6 w-6" /></span>
          <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-primary">{t("MKite Admin")}</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">{t("Admin Login")}</h1></div>
        </div>

        <form onSubmit={submitLogin} autoComplete="off" className="grid gap-4">
          <label className="block text-sm font-semibold text-slate-700">
            {t("Admin email")}
            <input name="admin-login-identity" type="email" required maxLength={254} autoComplete="off" placeholder={t("admin@gmail.com")} value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(error)} className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-primary focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            {t("Password")}
            <span className="relative mt-2 block">
              <input name="admin-login-secret" type={showPassword ? "text" : "password"} required maxLength={72} autoComplete="new-password" placeholder={t("Enter admin password")} value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(error)} className="h-12 w-full rounded-lg border border-slate-200 px-3 pr-12 font-normal outline-none focus:border-primary focus:ring-2 focus:ring-blue-100" />
              <button type="button" aria-label={showPassword ? t("Hide password") : t("Show password")} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-500 hover:text-primary">
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </span>
          </label>
          {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={submitting} className="mt-2 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? t("Signing in…") : t("Login")}
          </button>
        </form>
      </section>
    </main>
  );
}
