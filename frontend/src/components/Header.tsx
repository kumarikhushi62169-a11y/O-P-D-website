"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, LayoutDashboard, Menu, X } from "lucide-react";
import { useState } from "react";
import { brand } from "@/config/brand";
import { useLanguage } from "@/i18n/LanguageProvider";

const links = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/doctors", label: "Doctors" },
  { href: "/contact", label: "Contact" },
];

function LanguageSwitch({ locale, setLocale, t }: { locale: "en" | "hi"; setLocale: (locale: "en" | "hi") => void; t: (key: string) => string }) {
  return (
    <div className="inline-flex items-center rounded-lg border border-blue-100 bg-white p-1" aria-label={t("Language")}>
      {(["en", "hi"] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => setLocale(value)}
          aria-pressed={locale === value}
          className={`rounded-md px-2.5 py-1.5 text-xs font-bold transition ${locale === value ? "bg-primary text-white shadow-sm" : "text-slate-600 hover:bg-blue-50"}`}
        >
          {value === "en" ? "EN" : "हिंदी"}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { locale, setLocale, t } = useLanguage();
  const pathname = usePathname().replace(/\/+$/, "") || "/";

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-blue-100/80 bg-white/95 shadow-[0_8px_24px_rgba(15,55,115,0.06)] backdrop-blur">
      <nav className="mx-auto flex min-h-[70px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8" aria-label={t("Main navigation")}>
        <Link href="/" className="flex shrink-0 items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="grid h-10 w-10 place-items-center text-[#17A6A1]" aria-hidden="true">
            <Activity className="h-8 w-8 stroke-[2.5]" />
          </span>
          <span className="text-xl font-extrabold tracking-tight text-primary">{brand.name}</span>
        </Link>
        <div className="hidden items-center gap-7 md:flex">
          {links.map((link) => {
            const href = link.href.replace(/\/+$/, "") || "/";
            const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-blue-50 hover:text-primary ${active ? "bg-blue-50 text-primary" : "text-slate-600"}`}
              >
                {t(link.label)}
              </Link>
            );
          })}
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitch locale={locale} setLocale={setLocale} t={t} />
          <Link href="/admin/login" className="inline-flex items-center gap-2 rounded-lg border border-blue-100 px-3 py-2.5 text-sm font-semibold text-[#17447f] transition hover:bg-blue-50"><LayoutDashboard className="h-4 w-4" />{t("Admin Panel")}</Link>
          <Link href="/doctors" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">{t("Book Appointment")}</Link>
        </div>
        <div className="flex items-center gap-2 md:hidden"><LanguageSwitch locale={locale} setLocale={setLocale} t={t} />
        <button type="button" className="grid h-11 w-11 place-items-center rounded-lg text-slate-700" aria-label={open ? t("Close menu") : t("Open menu")} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
        </div>
      </nav>
      {open && (
        <div className="border-t border-blue-100 bg-white px-4 py-3 shadow-lg md:hidden">
          <div className="flex flex-col">
            {links.map((link) => {
              const href = link.href.replace(/\/+$/, "") || "/";
              const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-3 text-sm font-semibold transition-colors hover:bg-blue-50 ${active ? "bg-blue-50 text-primary" : "text-slate-700"}`}
                  onClick={() => setOpen(false)}
                >
                  {t(link.label)}
                </Link>
              );
            })}
            <Link href="/admin/login" className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg border border-blue-100 px-3 py-3 text-center text-sm font-semibold text-[#17447f] hover:bg-blue-50" onClick={() => setOpen(false)}><LayoutDashboard className="h-4 w-4" />{t("Admin Panel")}</Link>
            <Link href="/doctors" className="mt-2 rounded-lg bg-primary px-3 py-3 text-center text-sm font-bold text-white hover:bg-blue-700" onClick={() => setOpen(false)}>{t("Book Appointment")}</Link>
          </div>
        </div>
      )}
    </header>
  );
}
