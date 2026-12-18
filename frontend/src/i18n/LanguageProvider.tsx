"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { messages, translate, type Locale } from "./messages";

type LanguageContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
  formatNumber: (value: number) => string;
  formatCurrency: (value: number) => string;
  formatDate: (value: string | Date, options?: Intl.DateTimeFormatOptions) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);
const storageKey = "mkite-locale";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored === "en" || stored === "hi") {
      queueMicrotask(() => setLocaleState(stored));
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "hi" ? "hi-IN" : "en";
    document.documentElement.dataset.locale = locale;
  }, [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    window.localStorage.setItem(storageKey, nextLocale);
    setLocaleState(nextLocale);
  }, []);

  const t = useCallback((key: string, values?: Record<string, string | number>) => translate(locale, key, values), [locale]);
  const intlLocale = locale === "hi" ? "hi-IN" : "en-IN";
  const value = useMemo<LanguageContextValue>(() => ({
    locale,
    setLocale,
    t,
    formatNumber: (number) => new Intl.NumberFormat(intlLocale).format(number),
    formatCurrency: (number) => new Intl.NumberFormat(intlLocale, { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(number),
    formatDate: (date, options = { dateStyle: "medium" }) => new Intl.DateTimeFormat(intlLocale, options).format(new Date(date)),
  }), [intlLocale, locale, setLocale, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider.");
  return context;
}

export { messages };
