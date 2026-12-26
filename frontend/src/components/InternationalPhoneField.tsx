"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/max";
import { useLanguage } from "@/i18n/LanguageProvider";

type Country = { code: CountryCode; name: string; callingCode: string; flag: string };

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

function flagForCountry(code: string): string {
  return String.fromCodePoint(...Array.from(code.toUpperCase(), (letter) => letter.charCodeAt(0) + 127397));
}

const countries: Country[] = getCountries()
  .map((code) => ({
    code,
    name: countryNames.of(code) ?? code,
    callingCode: `+${getCountryCallingCode(code)}`,
    flag: flagForCountry(code),
  }))
  .sort((left, right) => left.name.localeCompare(right.name));

export function InternationalPhoneField({
  id,
  label,
  serverError = "",
  onValueChange,
}: {
  id: string;
  label: string;
  serverError?: string;
  onValueChange?: () => void;
}) {
  const { t } = useLanguage();
  const generatedId = useId().replace(/:/g, "");
  const searchId = `${id}-${generatedId}-country-search`;
  const listId = `${id}-${generatedId}-country-list`;
  const containerRef = useRef<HTMLDivElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>("IN");
  const [phone, setPhone] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState(false);

  const selected = countries.find((country) => country.code === selectedCountry) ?? countries[0];
  const parsedPhone = useMemo(() => {
    if (!phone.trim()) return undefined;
    try {
      return parsePhoneNumberFromString(phone, selectedCountry);
    } catch {
      return undefined;
    }
  }, [phone, selectedCountry]);
  const isValid = Boolean(parsedPhone?.isValid());
  const normalizedPhone = isValid ? parsedPhone?.number ?? "" : "";
  const storedCountry = selectedCountry;
  const storedCallingCode = `+${getCountryCallingCode(storedCountry)}`;
  const validationMessage = !phone.trim()
    ? t("Enter a phone number.")
    : isValid
      ? ""
      : t("Enter a valid phone number for {country}.", { country: selected.name });
  const visibleError = serverError || (touched ? validationMessage : "");

  useEffect(() => {
    phoneInputRef.current?.setCustomValidity(validationMessage);
  }, [validationMessage]);

  useEffect(() => {
    if (!open) return;
    const closeWhenOutside = (event: MouseEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", closeWhenOutside);
    return () => document.removeEventListener("mousedown", closeWhenOutside);
  }, [open]);

  const filteredCountries = countries.filter((country) =>
    `${country.name} ${country.code} ${country.callingCode}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  function selectCountry(country: Country): void {
    setSelectedCountry(country.code);
    setOpen(false);
    setSearch("");
    setTouched(true);
    onValueChange?.();
  }

  function updatePhone(value: string): void {
    setPhone(value);
    onValueChange?.();
    if (value.trim().startsWith("+")) {
      try {
        const parsed = parsePhoneNumberFromString(value);
        if (parsed?.country) setSelectedCountry(parsed.country);
      } catch {
        // Keep the selected country until the international number is complete.
      }
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">{label}</label>
      <div ref={containerRef} className="relative flex min-w-0 rounded-lg border border-slate-200 bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-blue-100">
        <button
          type="button"
          aria-label={t("Select country calling code")}
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex min-w-[106px] shrink-0 items-center justify-center gap-1.5 rounded-l-lg border-r border-slate-200 px-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:min-w-[120px]"
        >
          <span aria-hidden="true">{selected.flag}</span>
          <span>{selected.callingCode}</span>
          <span aria-hidden="true" className="text-xs text-slate-400">▾</span>
        </button>
        <input
          id={id}
          ref={phoneInputRef}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          required
          maxLength={40}
          value={phone}
          onChange={(event) => updatePhone(event.target.value)}
          onBlur={() => setTouched(true)}
          onInvalid={() => setTouched(true)}
          aria-invalid={Boolean(visibleError)}
          aria-describedby={visibleError ? `${id}-error` : undefined}
          placeholder={t("Enter phone number")}
          className="h-12 min-w-0 flex-1 rounded-r-lg px-3 font-normal outline-none"
        />
        <input type="hidden" name="patientMobile" value={normalizedPhone} />
        <input type="hidden" name="patientCountry" value={storedCountry} />
        <input type="hidden" name="patientCountryCode" value={storedCallingCode} />

        {open && (
          <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-[min(22rem,calc(100vw-3rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 p-2.5">
              <input
                id={searchId}
                type="search"
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setOpen(false);
                }}
                aria-label={t("Search countries and calling codes")}
                placeholder={t("Search country or code")}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <ul id={listId} role="listbox" aria-label={t("Countries")} className="max-h-56 overflow-y-auto p-1.5">
              {filteredCountries.map((country) => (
                <li key={country.code}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedCountry === country.code}
                    onClick={() => selectCountry(country)}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm text-slate-700 hover:bg-blue-50 aria-selected:bg-blue-50 aria-selected:font-semibold aria-selected:text-blue-800"
                  >
                    <span aria-hidden="true">{country.flag}</span>
                    <span className="min-w-0 flex-1 truncate">{country.name}</span>
                    <span className="shrink-0 text-slate-500">{country.callingCode}</span>
                  </button>
                </li>
              ))}
              {filteredCountries.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-500">{t("No countries found.")}</li>}
            </ul>
          </div>
        )}
      </div>
      {visibleError && <p id={`${id}-error`} role="alert" className="text-xs font-medium text-red-700">{visibleError}</p>}
    </div>
  );
}
