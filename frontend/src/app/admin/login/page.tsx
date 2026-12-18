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
      const message = requestError instanceof Error ? requestError.message : "Could not sign in.";
      setError(message === "API endpoint not found."
        ? t("Admin login API was not found. Deploy the latest backend and check the API URL.")
        : t(message));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-[calc(100vh-70px)] place-items-center bg-[linear-gradient(145deg,#edf5ff_0%,#f8fbff_48%,#e8f4ff_100%)] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_20px_60px_rgba(15,60,120,0.12)] sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-primary"><LockKeyhole className="h-6 w-6" /></span>
          <div><p className="text-sm font-bold uppercase tracking-[0.12em] text-primary">{t("MKite Admin")}</p><h1 className="mt-1 text-xl font-bold text-slate-900">{t("Admin Login")}</h1></div>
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
