"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartPulse, Menu, X } from "lucide-react";
import { useState } from "react";
import { brand } from "@/config/brand";

const links = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/doctors", label: "Doctors" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname().replace(/\/+$/, "") || "/";

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-blue-100/80 bg-white/95 shadow-[0_8px_24px_rgba(15,55,115,0.06)] backdrop-blur">
      <nav className="mx-auto flex min-h-[70px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="grid h-10 w-10 place-items-center text-primary" aria-hidden="true">
            <HeartPulse className="h-8 w-8 stroke-[2.5]" />
          </span>
          <span className="leading-tight">
            <span className="block text-xl font-extrabold tracking-tight text-navy">{brand.name}</span>
            <span className="block text-[10px] font-semibold tracking-[0.12em] text-slate-500">OPD CARE</span>
          </span>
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
                {link.label}
              </Link>
            );
          })}
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className="rounded-lg border border-blue-100 px-4 py-2 text-sm font-semibold text-[#17447f] transition hover:bg-blue-50">Login</Link>
          <Link href="/doctors" className="rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700">Book Appointment</Link>
        </div>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-lg text-slate-700 md:hidden" aria-label="Toggle menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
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
                  {link.label}
                </Link>
              );
            })}
            <Link href="/login" className="rounded-lg px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => setOpen(false)}>Login</Link>
            <Link href="/doctors" className="mt-2 rounded-lg bg-primary px-3 py-3 text-center text-sm font-bold text-white hover:bg-blue-700" onClick={() => setOpen(false)}>Book Appointment</Link>
          </div>
        </div>
      )}
    </header>
  );
}
