"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, LogOut, Mail, Phone, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useLanguage } from "@/i18n/LanguageProvider";

type InquiryStatus = "new" | "in-progress" | "resolved";
type StatusFilter = "all" | InquiryStatus;

type ContactInquiry = {
  id: string;
  name: string;
  email: string;
  phone: string;
  category: string;
  subject: string;
  message: string;
  status: InquiryStatus;
  createdAt: string | null;
};

type InboxData = {
  inquiries: ContactInquiry[];
  pagination: { page: number; limit: number; total: number; pages: number };
  counts: { all: number; new: number; inProgress: number; resolved: number };
};

const filters: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All messages" },
  { value: "new", label: "New" },
  { value: "in-progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

export default function AdminInquiriesPage() {
  const { t, formatDate } = useLanguage();
  const router = useRouter();
  const [adminName, setAdminName] = useState("");
  const [inbox, setInbox] = useState<InboxData | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadInbox(): Promise<void> {
      try {
        const { data: session } = await apiRequest<{ user: { name: string; role: string } }>("/api/auth/me");
        if (session.user.role !== "admin") {
          router.replace("/admin/login");
          return;
        }

        const params = new URLSearchParams({
          page: String(page),
          limit: "15",
          status,
        });
        const { data } = await apiRequest<InboxData>(`/api/contact?${params}`);
        if (active) {
          setAdminName(session.user.name);
          setInbox(data);
        }
      } catch (requestError) {
        if (!active) return;
        const message = requestError instanceof Error ? requestError.message : "Could not load contact messages.";
        if (message.toLowerCase().includes("sign in") || message.toLowerCase().includes("session")) {
          router.replace("/admin/login");
        } else {
          setError(message);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInbox();
    return () => {
      active = false;
    };
  }, [page, refreshKey, router, status]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setRefreshKey((current) => current + 1);
    }, 20000);
    return () => window.clearInterval(id);
  }, []);

  async function signOut(): Promise<void> {
    setError("");
    try {
      await apiRequest<{ loggedOut: boolean }>("/api/auth/logout", { method: "POST" });
      router.replace("/admin/login");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not sign out.");
    }
  }

  async function updateStatus(inquiry: ContactInquiry): Promise<void> {
    const nextStatus: InquiryStatus =
      inquiry.status === "new" ? "in-progress" : inquiry.status === "in-progress" ? "resolved" : "new";
    setUpdatingId(inquiry.id);
    setError("");

    try {
      await apiRequest<{ id: string; status: InquiryStatus }>(`/api/contact/${inquiry.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setLoading(true);
      setRefreshKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update this message.");
    } finally {
      setUpdatingId("");
    }
  }

  const pageCount = Math.max(1, inbox?.pagination.pages ?? 1);

  return (
    <main className="min-h-[calc(100vh-70px)] bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <ScrollReveal>
        <header className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-primary">MKite Admin</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{t("Contact inbox")}</h1>
            <p className="mt-2 text-sm text-slate-600">{t("Review and manage messages sent through your website.")}</p>
            {adminName && <p className="mt-3 text-sm font-medium text-slate-700">{t("Signed in as {name}", { name: adminName })}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => { setError(""); setLoading(true); setRefreshKey((current) => current + 1); }} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {t("Refresh")}
            </button>
            <button type="button" onClick={() => void signOut()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-700">
              <LogOut className="h-4 w-4" />
              {t("Sign out")}
            </button>
          </div>
        </header>
        </ScrollReveal>

        {error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

        <section className="mt-6 grid gap-4 sm:grid-cols-4" aria-label={t("Inquiry totals")}>
          {[
            { label: "Total messages", count: inbox?.counts.all ?? 0, style: "text-slate-950" },
            { label: "New", count: inbox?.counts.new ?? 0, style: "text-blue-700" },
            { label: "In Progress", count: inbox?.counts.inProgress ?? 0, style: "text-amber-700" },
            { label: "Resolved", count: inbox?.counts.resolved ?? 0, style: "text-emerald-700" },
          ].map((item) => (
            <ScrollReveal key={item.label} className="h-full">
            <div className="h-full rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">{t(item.label)}</p>
              <p className={`mt-2 text-3xl font-bold ${item.style}`}>{item.count}</p>
            </div>
            </ScrollReveal>
          ))}
        </section>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("Filter inquiries")}>
              {filters.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={status === filter.value}
                  onClick={() => {
                    setError("");
                    setLoading(true);
                    setPage(1);
                    setStatus(filter.value);
                  }}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${status === filter.value ? "bg-blue-50 text-primary" : "text-slate-600 hover:bg-slate-50"}`}
                >
                  {t(filter.label)}
                </button>
              ))}
            </div>
            <p className="text-sm text-slate-500">{t("{count} messages", { count: inbox?.pagination.total ?? 0 })}</p>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">{t("Loading messages…")}</div>
          ) : !inbox?.inquiries.length ? (
            <div className="p-12 text-center">
              <Mail className="mx-auto h-8 w-8 text-slate-300" />
              <h2 className="mt-3 font-semibold text-slate-900">{t("No messages here yet")}</h2>
              <p className="mt-1 text-sm text-slate-500">{t("New contact form submissions will appear in this inbox.")}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {inbox.inquiries.map((inquiry) => (
                <ScrollReveal key={inquiry.id}>
                <article className="break-words p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900">{inquiry.subject}</h2>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${inquiry.status === "new" ? "bg-blue-50 text-blue-700" : inquiry.status === "in-progress" ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>
                          {t(inquiry.status === "new" ? "New" : inquiry.status === "in-progress" ? "In Progress" : "Resolved")}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-600">
                        {inquiry.name} <span className="mx-1 text-slate-300">•</span> {inquiry.category}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                        <a href={`mailto:${inquiry.email}`} className="inline-flex min-w-0 items-center gap-1.5 break-all hover:text-primary">
                          <Mail className="h-4 w-4 shrink-0" />{inquiry.email}
                        </a>
                        {inquiry.phone && (
                          <a href={`tel:${inquiry.phone}`} className="inline-flex items-center gap-1.5 hover:text-primary">
                            <Phone className="h-4 w-4" />{inquiry.phone}
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:gap-3">
                      <time className="text-xs text-slate-500">
                        {inquiry.createdAt ? formatDate(inquiry.createdAt, { dateStyle: "medium", timeStyle: "short" }) : t("Date unavailable")}
                      </time>
                      <button
                        type="button"
                        onClick={() => void updateStatus(inquiry)}
                        disabled={updatingId === inquiry.id}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition disabled:opacity-60 ${inquiry.status === "new" ? "bg-amber-600 text-white hover:bg-amber-700" : inquiry.status === "in-progress" ? "bg-emerald-600 text-white hover:bg-emerald-700" : "border border-slate-200 text-slate-700 hover:bg-slate-50"}`}
                      >
                        <Check className="h-4 w-4" />
                        {updatingId === inquiry.id ? t("Saving…") : inquiry.status === "new" ? t("Mark in progress") : inquiry.status === "in-progress" ? t("Mark resolved") : t("Reopen")}
                      </button>
                    </div>
                  </div>
                  <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{inquiry.message}</p>
                </article>
                </ScrollReveal>
              ))}
            </div>
          )}

          <footer className="flex items-center justify-between border-t border-slate-200 px-5 py-4 sm:px-6">
            <p className="text-sm text-slate-500">{t("Page {page} of {pages}", { page, pages: pageCount })}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1 || loading} onClick={() => { setError(""); setLoading(true); setPage((current) => current - 1); }} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40" aria-label={t("Previous page")}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" disabled={page >= pageCount || loading} onClick={() => { setError(""); setLoading(true); setPage((current) => current + 1); }} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40" aria-label={t("Next page")}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}
