"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Bell,
  ChevronDown,
  Globe2,
  LayoutDashboard,
  Lock,
  LogOut,
  Medal,
  Menu,
  Moon,
  PanelLeft,
  Receipt,
  Scale,
  Search,
  Settings,
  Sun,
  Users,
  CalendarDays,
  Trophy,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth-actions";
import type { UserRole } from "@/lib/auth";

type NavLink = readonly [string, string, string];
type NavGroup = readonly [typeof Users, string, string, string, readonly NavLink[]];

export type EventOption = {
  id: string;
  name: string;
  zone: string;
  deadline: string | null;
  expires: string | null;
  payments: string;
  documents: string;
};
export function Organizer({
  events,
  name,
  role,
  contingent,
  children,
}: {
  events: EventOption[];
  name: string;
  role: UserRole;
  contingent?: { name: string; location?: string; status?: string };
  children: React.ReactNode;
}) {
  const params = useSearchParams(),
    path = usePathname(),
    router = useRouter();
  const event = events.find((e) => e.id === params.get("event")) ?? events[0],
    id = event?.id ?? "";
  const [mini, setMini] = useState(false),
    [mobile, setMobile] = useState(false),
    [menu, setMenu] = useState(""),
    [dark, setDark] = useState(false),
    [english, setEnglish] = useState(false),
    [now, setNow] = useState(0);
  const mobileButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const profileButton = useRef<HTMLButtonElement>(null);
  const alertsButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (mobile) closeButton.current?.focus();
  }, [mobile]);
  const closeNavigation = () => {
    setMobile(false);
    mobileButton.current?.focus();
  };
  useEffect(() => {
    setDark(localStorage.theme === "dark");
    setEnglish(localStorage.navLang === "en");
    setMini(localStorage.compact === "yes");
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setMenu("");
    setMobile(false);
  }, [params, path]);
  const team = role === "KONTINGEN",
    su = role === "SUPER_ADMIN",
    manager = su || role === "ADMIN";
  const t = (a: string, b: string) => (english ? b : a);
  const href = (route: string) =>
    team || !id ? route : route + (route.includes("?") ? "&" : "?") + "event=" + id;
  const home = team ? "/dashboard" : "/admin";
  const managementLinks: NavLink[] = manager ? [
    ["Pengaturan event", "Event settings", "/admin/setup"],
    ["Pelatih & ofisial", "Coaches & officials", "/admin/live?tab=official"],
    ["Riwayat audit", "Audit history", "/admin/live?tab=history"],
  ] : [];
  const userLinks: NavLink[] = su ? [["Pengguna", "Users", "/admin/users"]] : [];
  const groups: readonly NavGroup[] = team
    ? [
        [LayoutDashboard, "Ringkasan", "Overview", home, []],
        [Users, "Atlet", "Athletes", "/dashboard/athletes", []],
        [Trophy, "Kelas", "Classes", "/dashboard/entries", []],
        [Receipt, "Pembayaran", "Payments", "/dashboard/invoices", []],
        [Activity, "Mutasi atlet", "Athlete transfers", "/admin/live?tab=transfer", []],
      ]
    : [
        [LayoutDashboard, "Ringkasan", "Overview", home, []],
        [Users, "Atlet", "Athletes", "/admin/athletes", []],
        [Receipt, "Pembayaran", "Payments", "/admin/payments", []],
        ...(manager ? [[Trophy, "Kelas", "Classes", "/admin/classes", []] as const] : []),
        [CalendarDays, "Jadwal Tanding", "Match Schedule", "/admin/schedule", []],
        [Scale, "Timbang badan", "Weigh-in", "/admin/weigh-in", [
          ["Meja timbang", "Record weights", "/admin/weigh-in"],
          ["Impor jadwal timbang", "Import weigh-ins", "/admin/live?tab=weigh"],
          ...(manager
            ? [["Jadwal timbang per kelas", "Class weigh-in schedule", "/admin/weigh-in/schedule"] as const]
            : []),
        ]],
        [Medal, "Hasil", "Results", "/admin/live?tab=report", [
          ["Catat hasil", "Record scores", "/admin/live?tab=match"],
          ["Klasemen", "Standings", "/admin/live?tab=report"],
          ["Layar arena", "Arena display", "/admin/live?tab=arena"],
          ["Sertifikat", "Certificates", "/admin/live?tab=certificate"],
          ["Laporan kemenangan", "Win report", "/admin/live?tab=report&filter=wins"],
        ]],
        [Settings, "Lainnya", "More", "/admin?view=settings", [
          ["Kontingen", "Teams", "/admin?view=teams"],
          ["Mutasi atlet", "Athlete transfers", "/admin/live?tab=transfer"],
          ...managementLinks,
          ...userLinks,
          ["Preferensi", "Preferences", "/admin?view=settings"],
        ]],
      ];
  const tab = params.get("tab");
  const view = params.get("view");
  const current =
    path +
    (path === "/admin/live"
      ? `?tab=${team ? "transfer" : tab || "match"}${tab === "report" && params.get("filter") === "wins" ? "&filter=wins" : ""}`
      : (path === "/admin" || path === "/admin/setup") && view
        ? `?view=${view}`
        : "");
  const toggle = (v: string) => setMenu(menu === v ? "" : v);
  const language = () => {
    localStorage.navLang = english ? "id" : "en";
    setEnglish(!english);
  };
  const theme = () => {
    localStorage.theme = dark ? "light" : "dark";
    setDark(!dark);
  };
  const locked = event?.expires && Number(event.expires) <= now;
  useEffect(() => {
    if (!event?.expires) return;
    const ms = Number(event.expires) - Date.now();
    if (ms <= 0 || ms > 2147483000) return;
    const timer = setTimeout(() => {
      setNow(Date.now());
      router.refresh();
    }, ms + 100);
    return () => clearTimeout(timer);
  }, [event?.expires, router]);
  const status = locked
    ? t("Terkunci", "Locked")
    : t("Kunci otomatis", "Auto-lock");
  const alertCount =
    Number(event?.payments || 0) + Number(event?.documents || 0);
  const search = !team && event && (
    <form action="/admin" role="search" className="global-search">
      <Search />
      <input type="hidden" name="event" value={id} />
      <input
        type="search"
        name="q"
        required
        aria-label={t("Cari dalam event", "Search event")}
        placeholder={t(
          "Cari atlet, tim, atau tagihan…",
          "Find athlete, team or invoice…",
        )}
      />
    </form>
  );
  return (
    <div
      className={
        "organizer" +
        (mini ? " mini" : "") +
        (mobile ? " mobile" : "") +
        (dark ? " night" : "")
      }
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (mobile) closeNavigation();
          if (menu) {
            (menu === "alerts" ? alertsButton : profileButton).current?.focus();
            setMenu("");
          }
        }
      }}
    >
      <a href="#content" className="sr-only focus:not-sr-only">
        Lewati navigasi
      </a>
      {mobile && (
        <button
          className="shade"
          aria-label="Tutup menu"
          tabIndex={-1}
          onClick={closeNavigation}
        />
      )}
      <aside id="workspace-navigation" aria-label="Navigasi utama">
        <div className="brand">
          <span aria-hidden="true">TKD</span>
          <b>TKD Arena</b>
          <button
            aria-label="Tutup navigasi"
            className="mobile-only"
            ref={closeButton}
            onClick={closeNavigation}
          >
            <X />
          </button>
        </div>
        {team ? (
          <div className="picker">
            <span>{t("KONTINGEN", "TEAM")}</span>
            <p className="mt-1 break-words font-semibold">{contingent?.name || name}</p>
            {contingent?.location && <p className="muted text-sm">{contingent.location}</p>}
          </div>
        ) : event && (
          <label className="picker">
            <span>{t("EVENT AKTIF", "ACTIVE EVENT")}</span>
            <select
              value={id}
              title={event.name}
              onChange={(e) => {
                const next = new URLSearchParams({ event: e.target.value });
                for (const key of ["tab", "view"]) {
                  const value = params.get(key);
                  if (value) next.set(key, value);
                }
                router.push(`${path.startsWith("/admin/athletes/") ? "/admin/athletes" : path}?${next}`);
              }}
            >
              {events.map((e) => <option value={e.id} key={e.id}>{e.name}</option>)}
            </select>
          </label>
        )}
        <nav aria-label={t("Menu ruang kerja", "Workspace menu")}>
          {groups.map(([Icon, indo, en, route, items]) => {
            const title = t(indo, en),
              active = current === route || items.some((x) => x[2] === current) ||
                (route === "/admin/athletes" && path.startsWith("/admin/athletes/"));
            if (team && contingent?.status && contingent.status !== "UNLOCKED" &&
                (route === "/dashboard/athletes" || route === "/dashboard/entries")) {
              return (
                <div className="nav-locked" key={route} aria-disabled="true" title={title}>
                  <Icon aria-hidden="true" />
                  <span>{title}</span>
                  <Lock aria-hidden="true" className="nav-lock-icon" />
                  <span className="sr-only">{t("Terkunci", "Locked")}</span>
                </div>
              );
            }
            const link = (
              <Link
                key={route}
                title={title}
                className={active ? "selected" : ""}
                aria-current={current === route ? "page" : undefined}
                href={href(route)}
              >
                <Icon />
                <span>{title}</span>
              </Link>
            );
            return items.length ? (
              <details key={indo} open={active}>
                <summary
                  className={active ? "selected" : ""}
                  title={title}
                  onClick={() => {
                    if (mini) {
                      setMini(false);
                      localStorage.compact = "no";
                    }
                  }}
                >
                  <Icon />
                  <span>{title}</span>
                  <ChevronDown />
                </summary>
                {items.map(([a, b, r]) => (
                  <Link
                    key={r}
                    href={href(r)}
                    aria-current={current === r ? "page" : undefined}
                  >
                    {t(a, b)}
                  </Link>
                ))}
              </details>
            ) : (
              link
            );
          })}
        </nav>
      </aside>
      <header>
        <button
          className="desktop"
          aria-label="Ciutkan navigasi"
          aria-expanded={!mini}
          onClick={() => {
            localStorage.compact = mini ? "no" : "yes";
            setMini(!mini);
          }}
        >
          <PanelLeft />
        </button>
        <button
          className="mobile-only"
          aria-label="Navigasi"
          aria-expanded={mobile}
          aria-controls="workspace-navigation"
          ref={mobileButton}
          onClick={() => setMobile(!mobile)}
        >
          <Menu />
        </button>
        <strong title={event?.name ?? contingent?.name}>
          {event?.name || contingent?.name || (team ? "Kontingen" : "Penyelenggara")}
        </strong>
        {search}
        {!team && event && (
          <button
            aria-label="Notifikasi"
            aria-expanded={menu === "alerts"}
            ref={alertsButton}
            onClick={() => toggle("alerts")}
          >
            <Bell />
            {alertCount > 0 && <i />}
          </button>
        )}
        <button
          className="profile"
          aria-label="Profil"
          aria-expanded={menu === "profile"}
          ref={profileButton}
          onClick={() => toggle("profile")}
        >
          {name.slice(0, 1)}
        </button>
        {menu && (
          <div className="popup">
            {menu === "alerts" ? (
              <>
                <b>{t("Perlu ditinjau", "Needs review")}</b>
                <Link
                  href={href("/admin/payments?status=WAITING_CONFIRMATION")}
                >
                  {event?.payments} {t("pembayaran", "payments")}
                </Link>
                <Link href={href("/admin/athletes?status=PENDING")}>
                  {event?.documents} {t("berkas atlet", "athlete documents")}
                </Link>
                <p>
                  {status} · {event?.deadline ?? "—"}
                </p>
              </>
            ) : (
              <>
                <b>{name}</b>
                <p>{{ SUPER_ADMIN: "Super Admin", ADMIN: "Admin", PANITIA: "Panitia", KONTINGEN: "Kontingen" }[role]}</p>
                <button onClick={theme}>
                  {dark ? <Sun /> : <Moon />} {t("Tema", "Theme")} · {dark ? t("Gelap", "Dark") : t("Terang", "Light")}
                </button>
                <button onClick={language}>
                  <Globe2 /> {t("Bahasa navigasi", "Navigation language")} · {english ? "EN" : "ID"}
                </button>
                <form action={logoutAction}>
                  <button>
                    <LogOut /> {t("Keluar", "Sign out")}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </header>
      <main id="content" tabIndex={-1} onClick={() => setMenu("")}>
        <div className="mobile-only">{search}</div>
        {event && (
          <div
            role="status"
            className={
              "lockline " +
              (locked
                ? "closed"
                : !event.expires || Number(event.expires) - now < 86400000
                  ? "soon"
                  : "")
            }
          >
            <span>
              {status} ·{" "}
              {event.deadline || t("Atur hari terakhir", "Set final day")}{" "}
              {event.zone}
            </span>
            {manager && (
              <Link href={href("/admin/setup")}>
                {t("Pengaturan event", "Event settings")}
              </Link>
            )}
          </div>
        )}
        {params.get("view") === "settings" && path === "/admin" ? (
          <section className="panel">
            <h1>Preferensi</h1>
            <div className="flex flex-wrap gap-4 mt-4">
              <button className="primary" onClick={theme}>
                Tema · {dark ? "Gelap" : "Terang"}
              </button>
              <button className="primary" onClick={language}>
                Bahasa navigasi · {english ? "English" : "Indonesia"}
              </button>
            </div>
          </section>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
