"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LockKeyhole, Wifi, WifiOff } from "lucide-react";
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
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "offline">("checking");

  // Check backend status on page load
  useEffect(() => {
    const checkBackend = async () => {
      try {
        console.log("Checking backend health...");
        const response = await fetch("/api/health");
        
        if (!response.ok) {
          console.error("Health check failed:", response.status, response.statusText);
          setBackendStatus("offline");
          return;
        }
        
        const data = await response.json();
        console.log("Backend health response:", data);
        
        if (data.success && data.database === "connected") {
          setBackendStatus("online");
        } else {
          setBackendStatus("offline");
        }
      } catch (error) {
        console.error("Backend check error:", error);
        setBackendStatus("offline");
      }
    };
    
    checkBackend();
    
    // Retry every 30 seconds if offline
    const interval = setInterval(() => {
      if (backendStatus === "offline") {
        checkBackend();
      }
    }, 30000);
    
    return () => clearInterval(interval);
  }, [backendStatus]);

  async function submitLogin(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      // First test if backend is reachable with a health check
      try {
        const healthResponse = await fetch("/api/health");
        if (!healthResponse.ok) {
          throw new Error(`Health check failed: ${healthResponse.status}`);
        }
        console.log("Backend health check passed");
      } catch (healthError) {
        console.error("Backend health check failed:", healthError);
        const isProduction = process.env.NODE_ENV === "production";
        const backendUrl = isProduction 
          ? "https://o-p-d-website-1.onrender.com" 
          : "http://localhost:4100";
        setError(t(`Cannot connect to OPD backend. Please ensure the backend service is running at ${backendUrl}.`));
        return;
      }
      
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
    <main className="grid min-h-[calc(100vh-70px)] place-items-center bg-[linear-gradient(145deg,#edf5ff_0%,#f8fbff_48%,#e8f4ff_100%)] px-4 py-12">
      <section className="w-full max-w-md rounded-2xl border border-blue-100 bg-white p-6 shadow-[0_20px_60px_rgba(15,60,120,0.12)] sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-primary"><LockKeyhole className="h-6 w-6" /></span>
          <div><p className="text-sm font-bold uppercase tracking-[0.12em] text-primary">{t("MKite Admin")}</p><h1 className="mt-1 text-xl font-bold text-slate-900">{t("Admin Login")}</h1></div>
        </div>
        
        {/* Backend Status Indicator */}
        <div className={`mb-4 flex items-center gap-2 rounded-lg p-3 text-sm ${backendStatus === "online" ? "bg-green-50 text-green-700" : backendStatus === "offline" ? "bg-red-50 text-red-700" : "bg-blue-50 text-blue-700"}`}>
          {backendStatus === "online" ? <Wifi className="h-4 w-4" /> : backendStatus === "offline" ? <WifiOff className="h-4 w-4" /> : null}
          <span>
            {backendStatus === "online" ? t("OPD backend is online") : 
             backendStatus === "offline" ? t("OPD backend is offline - Please check Render deployment") : 
             t("Checking backend status...")}
          </span>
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
          <button type="submit" disabled={submitting || backendStatus === "offline"} className="mt-2 h-12 w-full rounded-lg bg-primary font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? t("Signing in…") : t("Login")}
          </button>
        </form>
      </section>
    </main>
  );
}
