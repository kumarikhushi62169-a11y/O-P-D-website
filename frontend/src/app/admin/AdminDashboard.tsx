"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, CalendarDays, ClipboardList, Hospital, LogOut, Mail, Plus, RefreshCw, Search, Stethoscope, Users } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useLanguage } from "@/i18n/LanguageProvider";

type Row = Record<string, unknown> & { _id?: string; id?: string };
type Tab = "overview" | "doctors" | "clinics" | "appointments" | "patients" | "tokens";
const tabIcons = { overview: Activity, doctors: Stethoscope, clinics: Hospital, appointments: CalendarDays, patients: Users, tokens: ClipboardList };
const idOf = (row: Row) => String(row._id ?? row.id ?? "");

export default function AdminDashboardPage() {
  const router = useRouter(); 
  const { t, formatDate, formatNumber } = useLanguage();
  const [tab, setTab] = useState<Tab>("overview");
  const [name, setName] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<Row[]>([]);
  const [clinics, setClinics] = useState<Row[]>([]);
  const [recent, setRecent] = useState<Row[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [edit, setEdit] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string | number | boolean>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const session = await apiRequest<{ user: { name: string; role: string } }>("/api/auth/me");
      if (session.data.user.role !== "admin") { router.replace("/admin/login"); return; }
      setName(session.data.user.name);
      const [stats, clinicResult] = await Promise.all([
        apiRequest<{ counts: Record<string, number>; recent: Row[] }>("/api/admin/stats"),
        apiRequest<Row[]>("/api/admin/clinics"),
      ]);
      setCounts(stats.data.counts); setRecent(stats.data.recent); setClinics(clinicResult.data);
      if (tab === "doctors") setRows((await apiRequest<Row[]>("/api/admin/doctors")).data);
      else if (tab === "clinics") setRows(clinicResult.data);
      else if (tab === "appointments") setRows((await apiRequest<Row[]>(`/api/admin/appointments?search=${encodeURIComponent(search)}`)).data);
      else if (tab === "patients") setRows((await apiRequest<Row[]>(`/api/admin/patients?search=${encodeURIComponent(search)}`)).data);
      else if (tab === "tokens") setRows((await apiRequest<Row[]>("/api/admin/tokens")).data);
      else setRows([]);
      setAuthorized(true);
    } catch (e) {
      const message = e instanceof Error ? e.message : t("Could not load dashboard data.");
      if (/sign in|session|permission/i.test(message)) router.replace("/admin/login"); else setError(message);
    } finally { setLoading(false); }
  }, [router, search, tab, t]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [load]);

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
    overview: [], doctors: ["name", "specialty", "clinicId", "timings", "consultationFee", "listingStatus"],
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
    return String(value);
  };

  if (!authorized) {
    return <main className="grid min-h-[calc(100vh-70px)] place-items-center bg-slate-50 px-4 py-12">
      {error
        ? <p role="alert" className="max-w-md rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
        : <p role="status" className="text-sm font-medium text-slate-600">{t("Checking administrator session…")}</p>}
    </main>;
  }

  return <main className="min-h-[calc(100vh-70px)] bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
    <div className="mx-auto max-w-7xl">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
        <div><p className="text-sm font-semibold text-primary">{t("OPD Care Administration")}</p><h1 className="mt-1 text-2xl font-extrabold text-slate-900">{t("Welcome, {name}", { name })}</h1><p className="mt-1 text-sm text-slate-500">{t("Manage your clinic operations and patient flow.")}</p></div>
        <div className="flex gap-2"><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"><RefreshCw className="h-4 w-4" />{t("Refresh")}</button><button onClick={() => void logout()} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white"><LogOut className="h-4 w-4" />{t("Sign out")}</button></div>
      </header>
      <div className="mb-6 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
        {(["overview", "doctors", "clinics", "appointments", "patients", "tokens"] as Tab[]).map((key) => { const Icon = tabIcons[key]; return <button key={key} onClick={() => { setTab(key); setForm({}); setEdit(null); }} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold ${tab === key ? "bg-primary text-white" : "text-slate-600 hover:bg-blue-50"}`}><Icon className="h-4 w-4" />{t(key[0].toUpperCase() + key.slice(1))}</button>; })}
        <a href="/admin/inquiries" className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-blue-50"><Mail className="h-4 w-4" />{t("Contact Inquiries")}</a>
      </div>
      {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {tab === "overview" ? <>
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(counts).map(([key, value]) => <article key={key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">{label(key)}</p><p className="mt-2 text-3xl font-extrabold text-slate-900">{formatNumber(value)}</p></article>)}</section>
        <section className="mt-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-bold text-slate-900">{t("Recent Appointments")}</h2><div className="space-y-3">{recent.map((item) => <div key={idOf(item)} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-3 text-sm"><span className="font-semibold">{String(item.patientName ?? "")}</span><span className="text-slate-500">{display(item, "appointmentDate")} · {display(item, "status")}</span></div>)}{!recent.length && <p className="text-sm text-slate-500">{t("No appointment activity yet.")}</p>}</div></section>
      </> : <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4"><div><h2 className="text-lg font-bold text-slate-900">{label(tab)}</h2><p className="text-sm text-slate-500">{t("Live records from your OPD database.")}</p></div><div className="flex gap-2">{["appointments", "patients"].includes(tab) && <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3"><Search className="h-4 w-4 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Search records")} className="w-36 py-2 text-sm outline-none sm:w-52" /></label>}{["doctors", "clinics"].includes(tab) && <button onClick={beginCreate} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white"><Plus className="h-4 w-4" />{t("Add new")}</button>}</div></div>
        {form && Object.keys(form).length > 0 && <form onSubmit={save} className="grid gap-3 border-b border-slate-100 bg-blue-50/50 p-4 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(form).map(([key, value]) => <label key={key} className="text-xs font-semibold text-slate-600">{label(key)}{typeof value === "boolean" ? <input type="checkbox" checked={value} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.checked }))} className="ml-2" /> : key === "clinicId" ? <select value={String(value)} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} className="mt-1 block w-full rounded-md border border-slate-200 bg-white p-2 text-sm"><option value="">{t("No clinic")}</option>{clinics.map((clinic) => <option key={idOf(clinic)} value={idOf(clinic)}>{String(clinic.clinicName)} — {String(clinic.city)}</option>)}</select> : ["listingStatus", "registrationStatus"].includes(key) ? <select value={String(value)} onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} className="mt-1 block w-full rounded-md border border-slate-200 bg-white p-2 text-sm">{(key === "listingStatus" ? ["pending", "published", "hidden"] : ["approved", "pending", "rejected"]).map((option) => <option key={option}>{option}</option>)}</select> : <input type={key === "yearsExperience" ? "number" : typeof value === "number" ? "number" : "text"} min={key === "yearsExperience" ? 0 : undefined} placeholder={key === "workingDays" ? t("e.g. Mon, Tue, Wed") : key === "opdSessions" ? t("e.g. 09:00-13:00, 17:00-20:00") : key === "competencies" ? t("Separate items with commas") : undefined} value={String(value)} onChange={(event) => setForm((old) => ({ ...old, [key]: typeof value === "number" ? Number(event.target.value) : event.target.value }))} className="mt-1 block w-full rounded-md border border-slate-200 bg-white p-2 text-sm" />}</label>)}<div className="flex items-end gap-2"><button disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">{busy ? t("Saving…") : t("Save")}</button><button type="button" onClick={() => { setEdit(null); setForm({}); }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">{t("Cancel")}</button></div></form>}
        {loading ? <div className="p-10 text-center text-sm text-slate-500">{t("Loading records…")}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{columns[tab].map((field) => <th key={field} className="px-4 py-3">{label(field)}</th>)}{["doctors", "clinics", "appointments"].includes(tab) && <th className="px-4 py-3">{t("Actions")}</th>}</tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={idOf(row)} className="hover:bg-blue-50/30">{columns[tab].map((field) => <td key={field} className="max-w-64 px-4 py-3 text-slate-700">{tab === "appointments" && field === "status" ? <select value={String(row.status)} onChange={(event) => void updateAppointment(row, event.target.value)} className="rounded-md border border-slate-200 bg-white p-1.5">        <option value="booked">{t("booked")}</option><option value="completed">{t("completed")}</option><option value="cancelled">{t("cancelled")}</option><option value="failed">{t("failed")}</option></select> : display(row, field)}</td>)}{["doctors", "clinics"].includes(tab) && <td className="space-x-3 whitespace-nowrap px-4 py-3"><button onClick={() => beginEdit(row)} className="font-semibold text-primary">{t("Edit")}</button><button onClick={() => void remove(row)} className="font-semibold text-red-600">{t("Delete")}</button></td>}</tr>)}{rows.length === 0 && <tr><td colSpan={columns[tab].length + 1} className="p-10 text-center text-slate-500">{t("No records found.")}</td></tr>}</tbody></table></div>}
      </section>}
    </div>
  </main>;
}
