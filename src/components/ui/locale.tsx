"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type Locale = "id" | "en";
const LocaleContext = createContext({
  locale: "id" as Locale,
  toggle: () => {},
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("id");
  useEffect(() => {
    const saved = localStorage.navLang;
    const browser = navigator.language.split("-")[0].toLowerCase();
    const selected =
      saved === "id" || saved === "en" ? saved : browser === "en" ? "en" : "id";
    document.documentElement.lang = selected;
    setLocale(selected);
  }, []);
  return (
    <LocaleContext.Provider
      value={{
        locale,
        toggle: () => {
          const next = locale === "id" ? "en" : "id";
          localStorage.navLang = next;
          document.documentElement.lang = next;
          setLocale(next);
        },
      }}
    >
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const { locale, toggle } = useContext(LocaleContext);
  return {
    locale,
    toggle,
    t: (id: string, en: string) => (locale === "en" ? en : id),
  };
}

export function Copy({ id, en }: { id: string; en: string }) {
  return useLocale().t(id, en);
}

export function LocaleButton() {
  const { locale, toggle, t } = useLocale();
  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-lg border border-current/20 px-2.5 py-1.5 text-xs font-semibold"
      aria-label={t("Ganti ke bahasa Inggris", "Switch to Indonesian")}
    >
      {locale.toUpperCase()}
    </button>
  );
}
