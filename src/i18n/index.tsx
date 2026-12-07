import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { OptionGroup } from "@/domain/catalog";
import { de } from "./de";
import { en, type Dictionary, type TranslationKey } from "./en";
import { ro } from "./ro";

export const LOCALES = ["en", "de", "ro"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", de: "Deutsch", ro: "Română" };
const STORAGE_KEY = "ts-locale";

const dictionaries: Record<Locale, Dictionary> = { en, de, ro };

export type TranslateParams = Record<string, string | number>;
export type Translate = (key: TranslationKey, params?: TranslateParams) => string;

export function translate(locale: Locale, key: TranslationKey, params?: TranslateParams): string {
  const template = dictionaries[locale][key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

interface I18nValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Translate;
  /** Label for a stored option slug, e.g. opt("interests", "wine"). Falls back to the slug. */
  opt: (group: OptionGroup, slug: string) => string;
  list: (items: string[]) => string;
  formatDate: (iso: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Server and first client render use the default language; the saved choice applies after hydration.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) setLocaleState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo<I18nValue>(() => {
    const t: Translate = (key, params) => translate(locale, key, params);
    return {
      locale,
      setLocale,
      t,
      opt: (group, slug) => {
        const key = `opt.${group}.${slug}`;
        return key in en ? translate(locale, key as TranslationKey) : slug;
      },
      list: (items) => new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items),
      formatDate: (iso) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)),
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
