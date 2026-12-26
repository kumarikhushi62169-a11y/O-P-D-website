"use client";

import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { io } from "socket.io-client";
import { API_BASE_URL, apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/i18n/LanguageProvider";

type TokenDetails = {
  doctorId: string;
  bookingReference: string;
  tokenNumber: number;
  tokenLabel: string;
  appointmentDate: string;
  status: "waiting" | "serving" | "completed" | "cancelled";
  queuePosition: number;
  estimatedWaitMinutes: number;
  doctorName: string;
  clinicName: string;
};

type TokenUpdate = Pick<
  TokenDetails,
  "bookingReference" | "appointmentDate" | "tokenNumber" | "queuePosition" | "estimatedWaitMinutes" | "status"
>;

function TrackTokenLookup() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const initialReference = searchParams.get("reference") ?? "";
  const [reference, setReference] = useState(initialReference);
  const [token, setToken] = useState<TokenDetails | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const tokenResultRef = useRef<HTMLElement | null>(null);

  const loadToken = useCallback(async (value: string): Promise<void> => {
    const normalizedReference = value.trim().toUpperCase();
    if (!normalizedReference) {
      setError(t("Enter your booking reference."));
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<TokenDetails>(`/api/tokens/${encodeURIComponent(normalizedReference)}`);
      setToken(response.data);
      setReference(normalizedReference);
      window.requestAnimationFrame(() => {
        tokenResultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    } catch (requestError) {
      setToken(null);
      setError(requestError instanceof Error ? t(requestError.message) : t("Could not load token status."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const bookingReference = token?.bookingReference;
  useEffect(() => {
    if (!bookingReference || !API_BASE_URL) return;

    const socket = io(API_BASE_URL, { withCredentials: true });
    socket.on("connect", () => socket.emit("token:join", bookingReference));
    socket.on("token:update", (update: TokenUpdate) => {
      if (update.bookingReference !== bookingReference) return;
      setToken((current) => current ? { ...current, ...update } : current);
    });

    const intervalId = window.setInterval(() => {
      apiRequest<TokenDetails>(`/api/tokens/${encodeURIComponent(bookingReference)}`)
        .then(({ data }) => {
          setToken(data);
          setError("");
        })
        .catch((requestError: unknown) => {
          setError(requestError instanceof Error ? requestError.message : "Could not refresh token status.");
        });
    }, 15000);

    return () => {
      window.clearInterval(intervalId);
      socket.disconnect();
    };
  }, [bookingReference]);

  async function cancelBooking(): Promise<void> {
    if (!token) return;
    setCancelling(true);
    setError("");
    try {
      await apiRequest(`/api/appointments/${encodeURIComponent(token.bookingReference)}/cancel`, { method: "POST" });
      await loadToken(token.bookingReference);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not cancel this appointment.");
    } finally {
      setCancelling(false);
    }
  }

  function submitLookup(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    void loadToken(reference);
  }

  return (
    <section className="mx-auto max-w-xl px-4 py-16">
      <ScrollReveal>
      <form onSubmit={submitLookup} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <h1 className="text-2xl font-bold text-slate-900">{t("Track My Token")}</h1>
        <p className="mt-2 text-sm text-slate-500">{t("Enter the booking reference shown after you book your token.")}</p>
        <label className="mt-6 block text-sm font-semibold text-slate-700">{t("Booking Reference")}
          <input
            name="reference"
            required
            value={reference}
            onChange={(event) => {
              setReference(event.target.value);
              setError("");
              if (token && event.target.value.trim().toUpperCase() !== token.bookingReference) setToken(null);
            }}
            placeholder="BK-..."
            autoComplete="off"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "track-token-error" : undefined}
            className="mt-2 h-12 w-full rounded-lg border border-slate-200 px-3 uppercase"
          />
        </label>
        {error && <p id="track-token-error" role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" aria-busy={loading} disabled={loading} className="mt-5 h-12 w-full rounded-lg bg-primary font-semibold text-white disabled:opacity-60">
          {loading ? t("Checking…") : t("Track Queue")}
        </button>
      </form>
      </ScrollReveal>

      {token && (
        <ScrollReveal className="mt-6">
        <article id="track-token-result" ref={tokenResultRef} tabIndex={-1} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-live="polite">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-500">{t("Your OPD token")}</p>
              <p className="mt-1 text-3xl font-bold text-primary">{token.tokenLabel}</p>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold capitalize text-blue-700">{t(token.status)}</span>
          </div>
          <dl className="mt-5 grid gap-3 text-sm text-slate-600">
            <div className="flex justify-between gap-4"><dt className="shrink-0">{t("Doctor")}</dt><dd className="min-w-0 break-words text-right font-medium text-slate-900">{token.doctorName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="shrink-0">{t("Clinic")}</dt><dd className="min-w-0 break-words text-right font-medium text-slate-900">{token.clinicName}</dd></div>
            <div className="flex justify-between gap-4"><dt className="shrink-0">{t("Appointment date")}</dt><dd className="min-w-0 break-words text-right font-medium text-slate-900">{token.appointmentDate}</dd></div>
            <div className="flex justify-between gap-4"><dt className="shrink-0">{t("Queue position")}</dt><dd className="min-w-0 break-words font-medium text-slate-900">{token.queuePosition || "—"}</dd></div>
            <div className="flex justify-between gap-4"><dt className="shrink-0">{t("Estimated wait")}</dt><dd className="min-w-0 break-words font-medium text-slate-900">{token.status === "waiting" ? t("{minutes} min", { minutes: token.estimatedWaitMinutes }) : "—"}</dd></div>
          </dl>
          {token.status === "waiting" && (
            <button type="button" onClick={cancelBooking} disabled={cancelling} className="mt-6 h-11 w-full rounded-lg border border-red-200 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60">
              {cancelling ? t("Cancelling…") : t("Cancel Appointment")}
            </button>
          )}
        </article>
        </ScrollReveal>
      )}
    </section>
  );
}

export default function TrackTokenPage() {
  return (
    <Suspense fallback={null}>
      <TrackTokenLookup />
    </Suspense>
  );
}
