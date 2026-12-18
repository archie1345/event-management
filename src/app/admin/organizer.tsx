"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Bell,
  ChevronDown,
  ClipboardList,
  FileBarChart,
  Globe2,
  LayoutDashboard,
  LogOut,
  Medal,
  Menu,
  Moon,
  PanelLeft,
  Scale,
  Search,
  Settings,
  Sun,
  Users,
  CalendarDays,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth-actions";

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
  children,
}: {
  events: EventOption[];
  name: string;
  role: string;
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
  const su = role === "SUPER_ADMIN",
    manager = role !== "PANITIA";
  const t = (a: string, b: string) => (english ? b : a);
  const href = (route: string) =>
    route + (route.includes("?") ? "&" : "?") + "event=" + id;
  const groups = [
    [LayoutDashboard, "Dasbor", "Dashboard", "/admin", []],
    [
      CalendarDays,
      "Data event",
      "Event data",
      manager ? "/admin/setup" : "/admin?view=teams",
      manager ? [["Event & kelas", "Events & classes", "/admin/setup"]] : [],
    ],
    [
      ClipboardList,
      "Pendaftaran",
      "Registration",
      "/admin/payments",
      [
        ["Kontingen", "Teams", "/admin?view=teams"],
        ["Pembayaran", "Payments", "/admin/payments"],
      ],
    ],
    [
      Users,
      "Atlet & staf",
      "Athletes & staff",
      "/admin/athletes",
      [
        ["Atlet", "Athletes", "/admin/athletes"],
        ["Mutasi", "Transfers", "/admin/live?tab=transfer"],
        ...(manager
          ? [
              [
                "Pelatih & ofisial",
                "Coaches & officials",
                "/admin/live?tab=official",
              ],
            ]
          : []),
      ],
    ],
    [
      Scale,
      "Timbang badan",
      "Weigh-in",
      "/admin/weigh-in",
      [
        ["Meja timbang", "Record weights", "/admin/weigh-in"],
        ["Impor & jadwal", "Import & schedule", "/admin/live?tab=weigh"],
      ],
    ],
    [
      Activity,
      "Pertandingan",
      "Matches",
      "/admin/live?tab=match",
      [
        ["Partai", "Matches", "/admin/live?tab=match"],
        ["Layar arena", "Arena display", "/admin/live?tab=arena"],
      ],
    ],
    [
      Medal,
      "Hasil",
      "Results",
      "/admin/live?tab=report",
      [
        ["Klasemen", "Standings", "/admin/live?tab=report"],
        ["Sertifikat", "Certificates", "/admin/live?tab=certificate"],
      ],
    ],
    [
      FileBarChart,
      "Laporan",
      "Reports",
      "/admin/live?tab=report&filter=wins",
      manager
        ? [
            ["Rekap", "Summary", "/admin/live?tab=report&filter=wins"],
            ["Riwayat audit", "Audit history", "/admin/live?tab=history"],
          ]
        : [],
    ],
    [
      Settings,
      "Pengaturan",
      "Settings",
      "/admin?view=settings",
      [
        ["Preferensi", "Preferences", "/admin?view=settings"],
        ...(su ? [["Pengguna", "Users", "/admin/users"]] : []),
      ],
    ],
  ] as const;
  const current =
    path +
    (params.get("tab")
      ? "?tab=" +
        params.get("tab") +
        (params.get("filter") === "wins" ? "&filter=wins" : "")
      : params.get("view")
        ? "?view=" + params.get("view")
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
  const search = (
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
          setMobile(false);
          setMenu("");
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
          onClick={() => setMobile(false)}
        />
      )}
      <aside aria-label="Navigasi utama">
        <div className="brand">
          <span>TI</span>
          <b>Jawa Timur</b>
          <button
            aria-label="Tutup navigasi"
            className="mobile-only"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <label className="picker">
          <span>{t("EVENT AKTIF", "ACTIVE EVENT")}</span>
          <select
            value={id}
            title={event?.name}
            onChange={(e) => router.push("/admin?event=" + e.target.value)}
          >
            {events.map((e) => (
              <option value={e.id} key={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <nav>
          {groups.map(([Icon, indo, en, route, items]) => {
            const title = t(indo, en),
              active = current === route || items.some((x) => x[2] === current);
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
          onClick={() => setMobile(!mobile)}
        >
          <Menu />
        </button>
        <strong title={event?.name}>{event?.name || "Penyelenggara"}</strong>
        {search}
        <button
          aria-label="Notifikasi"
          aria-expanded={menu === "alerts"}
          onClick={() => toggle("alerts")}
        >
          <Bell />
          {alertCount > 0 && <i />}
        </button>
        <button aria-label="Tema" title="Tema" onClick={theme}>
          {dark ? <Sun /> : <Moon />}
        </button>
        <button
          aria-label="Bahasa navigasi"
          title="Bahasa navigasi"
          onClick={language}
        >
          <Globe2 />
          {english ? "EN" : "ID"}
        </button>
        <button
          className="profile"
          aria-label="Profil"
          aria-expanded={menu === "profile"}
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
                <p>{role}</p>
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
      <main id="content" onClick={() => setMenu("")}>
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
            <div className="flex gap-4 mt-4">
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
