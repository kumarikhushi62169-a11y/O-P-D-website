"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CalendarDays, ClipboardList, Hospital, LogOut, Mail, Plus, RefreshCw, Search, Stethoscope, Users, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

type Row = Record<string, unknown> & { _id?: string; id?: string; servingToken?: { tokenNumber: number; bookingReference: string; queuePosition: number } };
type Tab = "overview" | "doctors" | "clinics" | "appointments" | "patients" | "tokens";
type ViewAllKind = null | "appointments" | "patients" | "doctors" | "clinics" | "tokens";

const tabIcons = { overview: Activity, doctors: Stethoscope, clinics: Hospital, appointments: CalendarDays, patients: Users, tokens: ClipboardList };
const idOf = (row: Row) => String(row._id ?? row.id ?? "");

const interactive = "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { t, formatDate, formatNumber } = useLanguage();
  const [tab, setTab] = useState<Tab>("overview");
  const [name, setName] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [clinics, setClinics] = useState<Row[]>([]);
  const [recentAppointments, setRecentAppointments] = useState<Row[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string | number | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [apptPage, setApptPage] = useState(1);
  const [patPage, setPatPage] = useState(1);
  const [apptPagination, setApptPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });
  const [patPagination, setPatPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });
  const [viewAll, setViewAll] = useState<ViewAllKind>(null);
  const [allRows, setAllRows] = useState<Row[]>([]);
  const [modalLoading, setModalLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const session = await apiRequest<{ user: { name: string; role: string } }>("/api/auth/me");
      if (session.data.user.role !== "admin") { router.replace("/admin/login"); return; }
      setName(session.data.user.name);
      const [stats, clinicResult, recentResp] = await Promise.all([
        apiRequest<{ counts: Record<string, number>; recent: Row[] }>("/api/admin/stats"),
        apiRequest<Row[]>("/api/admin/clinics"),
        apiRequest<{ appointments: Row[]; pagination: { page: number; limit: number; total: number; pages: number } }>("/api/admin/appointments?limit=20&page=1"),
      ]);
      setCounts(stats.data.counts);
      setRecentAppointments(recentResp.data.appointments);
      setClinics(clinicResult.data);
      let data: Row[] = [];
      if (tab === "doctors") data = (await apiRequest<Row[]>("/api/admin/doctors")).data;
      else if (tab === "clinics") data = clinicResult.data;
      else if (tab === "appointments") {
        const res = await apiRequest<{ appointments: Row[]; pagination: { page: number; limit: number; total: number; pages: number } }>(`/api/admin/appointments?page=${apptPage}&limit=20&search=${encodeURIComponent(search)}`);
        data = res.data.appointments;
        setApptPagination(res.data.pagination);
      } else if (tab === "patients") {
        const res = await apiRequest<{ patients: Row[]; pagination: { page: number; limit: number; total: number; pages: number } }>(`/api/admin/patients?page=${patPage}&limit=20&search=${encodeURIComponent(search)}`);
        data = res.data.patients;
        setPatPagination(res.data.pagination);
      } else if (tab === "tokens") data = (await apiRequest<Row[]>("/api/admin/tokens")).data;
      setRows(data);
      setAuthorized(true);
    } catch (e) {
      const message = e instanceof Error ? e.message : t("Could not load dashboard data.");
      if (/sign in|session|permission/i.test(message)) router.replace("/admin/login"); else setError(message);
    } finally { setLoading(false); }
  }, [router, search, tab, apptPage, patPage, t]);

  const refreshStats = useCallback(async () => {
    try {
      const stats = await apiRequest<{ counts: Record<string, number>; recent: Row[] }>("/api/admin/stats");
      setCounts(stats.data.counts);
      setRecentAppointments((await apiRequest<{ appointments: Row[] }>("/api/admin/appointments?limit=20&page=1")).data.appointments);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (/sign in|session|permission/i.test(message)) router.replace("/admin/login");
    }
  }, [router]);

  useEffect(() => {
    if (!authorized || tab !== "overview") return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshStats();
    }, 20000);
    return () => window.clearInterval(id);
  }, [authorized, tab, refreshStats]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const loadAll = useCallback(async (kind: ViewAllKind) => {
    setModalLoading(true); setError("");
    try {
      let collected: Row[] = [];
      if (kind === "appointments") {
        let page = 1;
        let pages = 1;
        while (page <= pages) {
          const res = await apiRequest<{ appointments: Row[]; pagination: { page: number; limit: number; total: number; pages: number } }>(`/api/admin/appointments?page=${page}&limit=200&search=${encodeURIComponent(search)}`);
          collected = collected.concat(res.data.appointments);
          pages = res.data.pagination.pages;
          page += 1;
        }
      } else if (kind === "patients") {
        let page = 1;
        let pages = 1;
        while (page <= pages) {
          const res = await apiRequest<{ patients: Row[]; pagination: { page: number; limit: number; total: number; pages: number } }>(`/api/admin/patients?page=${page}&limit=200&search=${encodeURIComponent(search)}`);
          collected = collected.concat(res.data.patients);
          pages = res.data.pagination.pages;
          page += 1;
        }
      } else if (kind === "doctors") collected = (await apiRequest<Row[]>("/api/admin/doctors")).data;
      else if (kind === "clinics") collected = (await apiRequest<Row[]>("/api/admin/clinics")).data;
      else if (kind === "tokens") collected = (await apiRequest<Row[]>("/api/admin/tokens")).data;
      setAllRows(collected);
      setViewAll(kind);
    } catch (e) {
      const message = e instanceof Error ? e.message : t("Could not load records.");
      if (/sign in|session|permission/i.test(message)) router.replace("/admin/login"); else setError(message);
    } finally { setModalLoading(false); }
  }, [search, router, t]);

  const closeViewAll = () => { setViewAll(null); setAllRows([]); setModalLoading(false); };

  const beginCreate = () => {
    setEdit(null);
    setForm(tab === "doctors"
      ? { name: "", specialty: "", qualification: "", yearsExperience: "", competencies: "", clinicId: "", profileImageUrl: "", timings: "", workingDays: "", opdSessions: "", consultationFee: 0, verified: false, listingStatus: "pending" }
      : { clinicName: "", address: "", city: "", state: "", pincode: "", contactPhone: "", registrationStatus: "approved" });
  };
  const beginEdit = (row: Row) => {
    setEdit(row);
    const fields = tab === "doctors"
      ? ["name", "specialty", "qualification", "yearsExperience", "competencies", "clinicId", "profileImageUrl", "timings", "workingDays", "opdSessions", "consultationFee", "verified", "listingStatus"]
      : ["clinicName", "address", "city", "state", "pincode", "contactPhone", "registrationStatus"];
    const values: Record<string, string | number | boolean> = {};
    fields.forEach((field) => {
      const rawValue = field === "clinicId" && row.clinicId && typeof row.clinicId === "object" ? (row.clinicId as Row)._id ?? "" : row[field];
      if (field === "workingDays" && Array.isArray(rawValue)) values[field] = rawValue.join(", ");
      else if (field === "competencies" && Array.isArray(rawValue)) values[field] = rawValue.join(", ");
      else if (field === "opdSessions" && Array.isArray(rawValue)) values[field] = rawValue
        .filter((session): session is Row => typeof session === "object" && session !== null)
        .map((session) => `${String(session.startTime ?? "")}-${String(session.endTime ?? "")}`).join(", ");
      else if (["string", "number", "boolean"].includes(typeof rawValue)) values[field] = rawValue as string | number | boolean;
      else if (["specialty", "qualification", "yearsExperience", "competencies", "clinicId", "profileImageUrl", "timings", "workingDays", "opdSessions"].includes(field)) values[field] = "";
    });
    setForm(values);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const endpoint = tab === "doctors" ? "/api/admin/doctors" : "/api/admin/clinics";
      await apiRequest(edit ? `${endpoint}/${idOf(edit)}` : endpoint, { method: edit ? "PATCH" : "POST", body: JSON.stringify(form) });
      setForm({}); setEdit(null); await load();
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not save this record.")); }
    finally { setBusy(false); }
  };
  const remove = async (row: Row) => {
    if (!window.confirm(t("Delete this record? Related records are protected."))) return;
    setError("");
    try { await apiRequest(`/api/admin/${tab}/${idOf(row)}`, { method: "DELETE" }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : t("Could not delete this record.")); }
  };
  const updateAppointment = async (row: Row, status: string) => {
    try { await apiRequest(`/api/admin/appointments/${idOf(row)}/status`, { method: "PATCH", body: JSON.stringify({ status }) }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : t("Could not update appointment.")); }
  };
  const toggleOpdStatus = async (row: Row, field: "isOpen" | "isPaused") => {
    try {
      await apiRequest(`/api/admin/doctors/${idOf(row)}/opd-status`, { method: "PATCH", body: JSON.stringify({ [field]: !row[field] }) });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not update OPD status.")); }
  };
  const callNextToken = async (row: Row) => {
    if (!window.confirm(t("Call the next waiting token?"))) return;
    try {
      await apiRequest(`/api/admin/doctors/${idOf(row)}/call-next`, { method: "POST" });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not call next token.")); }
  };
  const completeToken = async (row: Row) => {
    if (!row.servingToken || !row.servingToken.bookingReference) return;
    if (!window.confirm(t("Mark current consultation as completed?"))) return;
    try {
      await apiRequest(`/api/tokens/${row.servingToken.bookingReference}/status`, { method: "PATCH", body: JSON.stringify({ status: "completed" }) });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : t("Could not complete consultation.")); }
  };
  const logout = async () => {
    setError("");
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      router.replace("/admin/login");
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : t("Could not sign out."));
    }
  };
  const metricLabels: Record<string, string> = { doctors: "Doctors", clinics: "Clinics", appointments: "Appointments", patients: "Patients", tokens: "Tokens", pendingAppointments: "Pending Appointments", newInquiries: "New Inquiries" };
  const columns: Record<Tab, string[]> = {
    overview: [], doctors: ["name", "specialty", "timings", "isOpen", "isPaused", "servingToken", "listingStatus"],
    clinics: ["clinicName", "city", "contactPhone", "registrationStatus"],
    appointments: ["patientName", "patientMobile", "doctorId", "appointmentDate", "bookingReference", "status"],
    patients: ["name", "mobile", "appointments", "lastVisit"],
    tokens: ["bookingReference", "tokenNumber", "appointmentDate", "doctorId", "status", "queuePosition"],
  };
  const label = (key: string) => t(metricLabels[key] ?? key.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase()));
  const display = (row: Row, field: string) => {
    const value = row[field];
    if (value == null || value === "") return "—";
    if (typeof value === "object") { const object = value as Row; return String(object.name ?? object.clinicName ?? object.city ?? "—"); }
    if (field.toLowerCase().includes("date") || field === "lastVisit") return formatDate(String(value));
    if (field === "isOpen") return value ? <span className="text-xs font-semibold text-emerald-700 bg-emerald-50/50 px-2 py-0.5 rounded">{t("Open")}</span> : <span className="text-xs font-semibold text-rose-700 bg-rose-50/50 px-2 py-0.5 rounded">{t("Closed")}</span>;
    if (field === "isPaused") return value ? <span className="text-xs font-semibold text-amber-800 bg-amber-50/50 px-2 py-0.5 rounded">{t("Paused")}</span> : <span className="text-xs font-semibold text-slate-500">{t("Active")}</span>;
    if (field === "servingToken") {
      const token = value as { tokenNumber: number } | null | undefined;
      if (!token) return <span className="text-xs text-slate-400">—</span>;
      return <span className="text-xs font-semibold text-blue-700 bg-blue-50/50 px-2 py-0.5 rounded">#{String(token.tokenNumber).padStart(3, "0")}</span>;
    }
    return String(value);
  };

  if (!authorized) {
    return <main className="grid min-h-[calc(100vh-70px)] place-items-center bg-slate-50 px-4 py-12">
      {error
        ? <p role="alert" className="max-w-md rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
        : <p className="text-sm font-medium text-slate-600">{t("Checking administrator session…")}</p>}
    </main>;
  }

  return <main className="min-h-[calc(100vh-70px)] bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-7xl">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
        <div><p className="text-sm font-semibold text-primary">{t("OPD Care Administration")}</p><h1 className="mt-1 text-2xl font-extrabold text-slate-900">{t("Welcome, {name}", { name })}</h1><p className="mt-1 text-sm text-slate-500">{t("Manage your clinic operations and patient flow.")}</p></div>
        <div className="flex gap-2"><button onClick={() => void load()} className={`${interactive} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}><RefreshCw className="h-4 w-4" />{t("Refresh")}</button><button onClick={() => void logout()} className={`${interactive} bg-slate-900 text-white hover:bg-slate-800`}><LogOut className="h-4 w-4" />{t("Sign out")}</button></div>
      </header>
      <div className="mb-6 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
        {(["overview", "doctors", "clinics", "appointments", "patients", "tokens"] as Tab[]).map((key) => { const Icon = tabIcons[key]; return <button key={key} onClick={() => { setTab(key); setForm({}); setEdit(null); }} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer ${tab === key ? "bg-primary text-white" : "text-slate-600 hover:bg-blue-50"}`}><Icon className="h-4 w-4" />{t(key[0].toUpperCase() + key.slice(1))}</button>; })}
        <a href="/admin/inquiries" className={`${interactive} text-slate-600 hover:bg-blue-50`}><Mail className="h-4 w-4" />{t("Contact Inquiries")}</a>
      </div>
      {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {viewAll && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[85vh] overflow-y-auto border border-slate-200">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 p-5">
              <h2 className="text-lg font-bold text-slate-900">{t("View All")} — {t(label(viewAll))}</h2>
              <button onClick={closeViewAll} className={`${interactive} text-slate-600 hover:bg-slate-100`}><X className="h-4 w-4" />{t("Close")}</button>
            </div>
            <div className="p-4 overflow-x-auto">
              <div className="min-w-[720px]">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>{columns[viewAll].map((field) => <th key={field} className="px-4 py-3">{label(field)}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allRows.map((row) => (
                      <tr key={idOf(row)} className="hover:bg-blue-50/30 cursor-pointer">
                        {columns[viewAll].map((field) => {
                          const value = row[field];
                          let cell: React.ReactNode = "—";
                          if (value != null && value !== "") {
                            if (typeof value === "object") { const object = value as Row; cell = String(object.name ?? object.clinicName ?? object.city ?? "—"); }
                            else if (field.toLowerCase().includes("date") || field === "lastVisit") cell = formatDate(String(value));
                            else cell = String(value);
                          }
                          return <td key={field} className="px-4 py-3 text-slate-700 max-w-64 truncate">{cell}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-slate-500">{t("{count} records", { count: allRows.length })}</p>
              </div>
            </div>
          </div>
        </div>
      )}
      {tab === "overview" ? <>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(counts).map(([key, value]) => <article key={key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">{label(key)}</p><p className="mt-2 text-3xl font-extrabold text-slate-900">{formatNumber(value)}</p></article>)}</section>
        <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-4 border-b border-slate-100 pb-2">
            <h2 className="mb-0 text-lg font-bold text-slate-900">{t("Recent Appointments")}</h2>
            <button onClick={() => { setTab("appointments"); setForm({}); setEdit(null); }} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>{t("View All")}</button>
          </div>
          <div className="max-h-[340px] overflow-y-auto pr-2 space-y-2">
            {recentAppointments.map((item) => <div key={idOf(item)} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 text-sm"><span className="font-semibold">{String(item.patientName ?? "")}</span><span className="text-slate-500">{display(item, "appointmentDate")} · {display(item, "status")}</span></div>)}
            {!recentAppointments.length && <p className="text-sm text-slate-500">{t("No appointment activity yet.")}</p>}
          </div>
        </section>
      </> : <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div><h2 className="text-lg font-bold text-slate-900">{label(tab)}</h2><p className="text-sm text-slate-500">{t("Live records from your OPD database.")}</p></div>
          <div className="flex gap-2">
            {["appointments", "patients"].includes(tab) && <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400" /><input value={search} onChange={(event) => { setSearch(event.target.value); if (tab === "appointments") setApptPage(1); else setPatPage(1); }} placeholder={t("Search records")} className="w-36 py-2 text-sm outline-none sm:w-52" /></label>}
            {["doctors", "clinics"].includes(tab) && <button onClick={beginCreate} className={`${interactive} bg-primary text-white hover:bg-primary/90`}><Plus className="h-4 w-4" />{t("Add new")}</button>}
            {tab === "appointments" && <button onClick={() => void loadAll("appointments")} disabled={modalLoading} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60`}>{modalLoading ? t("Loading…") : t("View All")}</button>}
            {tab === "patients" && <button onClick={() => void loadAll("patients")} disabled={modalLoading} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60`}>{modalLoading ? t("Loading…") : t("View All")}</button>}
            {["doctors", "clinics", "tokens"].includes(tab) && <button onClick={() => void loadAll(tab)} disabled={modalLoading} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60`}>{modalLoading ? t("Loading…") : t("View All")}</button>}
          </div>
        </div>
        {form && Object.keys(form).length > 0 && <form onSubmit={save} className="grid gap-3 border-b border-slate-100 bg-blue-50/50 p-4 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(form).map(([key, value]) => <label key={key} className="text-xs font-semibold text-slate-600">{label(key)}{typeof value === "boolean" ? <input type="checkbox" checked={value} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.checked }))} className="ml-2 cursor-pointer" /> : key === "clinicId" ? <select value={String(value)} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} className="mt-1 block w-full rounded-md border border-slate-200 bg-white p-2 text-sm cursor-pointer"><option value="">{t("No clinic")}</option>{clinics.map((clinic) => <option key={idOf(clinic)} value={idOf(clinic)}>{String(clinic.clinicName)} — {String(clinic.city)}</option>)}</select> : ["listingStatus", "registrationStatus"].includes(key) ? <select value={String(value)} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} className="mt-1 block w-full rounded-md border border-slate-200 bg-white p-2 text-sm cursor-pointer">{(key === "listingStatus" ? ["pending", "published", "hidden"] : ["approved", "pending", "rejected"]).map((option) => <option key={option}>{option}</option>)}</select> : <input type={key === "yearsExperience" ? "number" : typeof value === "number" ? "number" : "text"} min={key === "yearsExperience" ? 0 : undefined} placeholder={key === "workingDays" ? t("e.g. Mon, Tue, Wed") : key === "opdSessions" ? t("e.g. 09:00-13:00, 17:00-20:00") : key === "competencies" ? t("Separate items with commas") : undefined} value={String(value)} onChange={(event) => setForm((old) => ({ ...old, [key]: typeof value === "number" ? Number(event.target.value) : event.target.value }))} className="mt-1 block w-full rounded-md border border-slate-200 bg-white p-2 text-sm" />}</label>)}<div className="flex items-end gap-2"><button disabled={busy} className={`${interactive} bg-primary text-white disabled:opacity-60 disabled:cursor-not-allowed`}>{t("Save")}</button><button type="button" onClick={() => { setForm({}); setEdit(null); }} className={`${interactive} text-slate-600 hover:bg-slate-100`}>{t("Cancel")}</button></div></form>}
        {loading ? <div className="p-10 text-center text-sm text-slate-500">{t("Loading records…")}</div> : <div className="overflow-x-auto">
          <div className="min-w-[720px] max-h-[64vh] overflow-y-auto border border-slate-200 rounded-xl bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 sticky top-0 z-10">
                <tr>
                  {columns[tab].map((field) => <th key={field} className="px-4 py-3">{label(field)}</th>)}
                  {["doctors", "clinics", "appointments"].includes(tab) && <th className="px-4 py-3">{t("Actions")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => <tr key={idOf(row)} className="hover:bg-blue-50/30">
                  {columns[tab].map((field) => {
                    const isPatientName = tab === "patients" && field === "name";
                    const base = <td key={field} className="px-4 py-3 text-slate-700 max-w-64 truncate">{tab === "patients" && field === "name" ? <>
                      {String(row.name ?? "")}{row.needsReview ? <span className="ml-2 text-xs font-semibold text-orange-700 bg-orange-50/50 px-2 py-0.5 rounded cursor-default">Verify</span> : null}
                    </> : display(row, field)}</td>;
                    return base;
                  })}
                  {["doctors", "clinics"].includes(tab) && <td className="space-x-2 whitespace-nowrap px-4 py-3"><button onClick={() => beginEdit(row)} className={`${interactive} text-primary hover:text-primary/80 text-xs`}>{t("Edit")}</button>{tab === "doctors" && (<><button onClick={() => toggleOpdStatus(row, "isOpen")} className={`text-xs font-semibold px-2 py-1 rounded cursor-pointer ${row.isOpen ? "text-emerald-700 bg-emerald-50/50" : "text-rose-700 bg-rose-50/50"}`}>{row.isOpen ? t("Close") : t("Open")}</button><button onClick={() => toggleOpdStatus(row, "isPaused")} className={`text-xs font-semibold px-2 py-1 rounded cursor-pointer ${row.isPaused ? "text-amber-800 bg-amber-50/50" : "text-slate-600 bg-slate-50/50"}`}>{row.isPaused ? t("Resume") : t("Pause")}</button>{row.servingToken ? <button onClick={() => completeToken(row)} className="text-xs font-semibold text-red-700 bg-red-50/50 px-2 py-1 rounded cursor-pointer">{t("Complete")}</button> : null}{row.isPaused ? null : <button onClick={() => callNextToken(row)} className="text-xs font-semibold text-blue-700 bg-blue-50/50 px-2 py-1 rounded cursor-pointer">{t("Call Next")}</button>}</>)}</td>}
                  {tab === "appointments" && <td className="px-4 py-3"><select value={String(row.status)} onChange={(event) => void updateAppointment(row, event.target.value)} className="rounded-md border border-slate-200 bg-white p-1.5 text-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">        <option value="booked">{t("booked")}</option><option value="completed">{t("completed")}</option><option value="cancelled">{t("cancelled")}</option><option value="failed">{t("failed")}</option></select></td>}
                </tr>)}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                {tab === "appointments" ? t("Page {page} of {pages} · {total} records", { page: apptPagination.page, pages: apptPagination.pages, total: apptPagination.total }) :
                 tab === "patients" ? t("Page {page} of {pages} · {total} records", { page: patPagination.page, pages: patPagination.pages, total: patPagination.total }) : t("{count} records", { count: rows.length })}
              </p>
              <div className="flex gap-1">
                {tab === "appointments" && <button type="button" disabled={apptPage <= 1 || loading} onClick={() => { setError(""); setApptPage((c) => c - 1); }} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed`} aria-label={t("Previous page")}><RefreshCw className="h-3 w-3 rotate-180" /></button>}
                {tab === "appointments" && <button type="button" disabled={apptPage >= apptPagination.pages || loading} onClick={() => { setError(""); setApptPage((c) => c + 1); }} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed`} aria-label={t("Next page")}><RefreshCw className="h-3 w-3" /></button>}
                {tab === "patients" && <button type="button" disabled={patPage <= 1 || loading} onClick={() => { setError(""); setPatPage((c) => c - 1); }} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed`} aria-label={t("Previous page")}><RefreshCw className="h-3 w-3 rotate-180" /></button>}
                {tab === "patients" && <button type="button" disabled={patPage >= patPagination.pages || loading} onClick={() => { setError(""); setPatPage((c) => c + 1); }} className={`${interactive} text-sm border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed`} aria-label={t("Next page")}><RefreshCw className="h-3 w-3" /></button>}
              </div>
            </div>
          </div>
        </div>}
      </section>}
    </div>
  </main>;
}