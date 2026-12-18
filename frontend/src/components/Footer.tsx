"use client";

import { Mail, MapPin, ShieldCheck } from "lucide-react";
import { brand } from "@/config/brand";
import { useLanguage } from "@/i18n/LanguageProvider";

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="mt-auto bg-navy text-blue-100">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="mb-3 flex items-center gap-2 text-xl font-bold text-white">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-[#7db8ff]"><ShieldCheck className="h-5 w-5" /></span>
            <span>{brand.name}</span>
          </div>
          <p className="text-xs font-semibold text-white">{t("OPD Management System")}</p>
          <p className="mt-3 text-sm leading-6">{t("Streamlining healthcare appointment management for doctors and patients.")}</p>
          <p className="mt-4 flex items-center gap-2 text-sm"><ShieldCheck className="h-4 w-4" /> {t("Secure & Encrypted")}</p>
        </div>
        <div>
          <h3 className="mb-3 font-semibold text-white">{t("Policies")}</h3>
          <div className="flex flex-col gap-2 text-sm">
            <a href="https://mkite.co.in/terms" className="hover:text-white">{t("Terms of Use")}</a>
            <a href="https://mkite.co.in/privacy" className="hover:text-white">{t("Privacy Policy")}</a>
            <a href="https://mkite.co.in/refund" className="hover:text-white">{t("Cancellations & Refunds")}</a>
          </div>
        </div>
        <div>
          <h3 className="mb-3 font-semibold text-white">{t("Contact Us")}</h3>
          <div className="flex flex-col gap-2 text-sm">
            <a href={`mailto:${brand.supportEmail}`} className="flex min-w-0 items-center gap-2 break-all hover:text-white"><Mail className="h-4 w-4 shrink-0" /><span className="min-w-0">{brand.supportEmail}</span></a>
            <a href="https://wa.me/916395819007" className="hover:text-white">WhatsApp</a>
            <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" />Uttar Pradesh, India</p>
          </div>
        </div>
        <div>
          <h3 className="mb-3 font-semibold text-white">{t("About")}</h3>
          <p className="text-sm leading-6">{t("Mkite is a comprehensive OPD management system designed to streamline healthcare appointment scheduling and patient management.")}</p>
          <p className="mt-3 text-sm">Website: <a href="https://mkite.in" className="hover:text-white">mkite.in</a></p>
        </div>
      </div>
      <div className="border-t border-white/15 px-4 py-4 text-center text-xs text-blue-200/80">
        © {new Date().getFullYear()} Mkite. All rights reserved. Working under Indian IT Act 2000, Indian Contract Act 1872, Consumer Protection Act 1986, Intellectual Property Rights Act 1957.
      </div>
    </footer>
  );
}
