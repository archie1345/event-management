"use client";
import Link from "next/link";
import { stopImpersonation } from "@/actions/impersonation";
import { useLocale } from "@/components/ui/locale";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Database,
  Globe2,
  LayoutDashboard,
  Lock,
  LockOpen,
  LogOut,
  Medal,
  Menu,
  Moon,
  PanelLeft,
  Receipt,
  Scale,
  Sun,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { logoutAction } from "@/actions/auth-actions";
import { operate } from "@/actions/live";
import type { UserRole } from "@/lib/auth";

type NavLink = readonly [string, string, string];
type NavGroup = readonly [
  typeof Users,
  string,
  string,
  string,
  readonly NavLink[],
];

export type EventOption = {
  id: string;
  name: string;
  slug?: string;
  zone: string;
  registrationOpen?: boolean;
  deadline: string | null;
  expires: string | null;
  unlockedUntil?: string | null;
  unlockedExpires?: string | null;
  payments: string;
  documents: string;
  transfers?: string;
};

const navIcons = new Map([
  [LayoutDashboard, "MdMdOutlineDashboard"],
  [Users, "FiFiUsers"],
  [Database, "RiRiDatabase2Fill"],
  [ClipboardList, "HiHiOutlineClipboardList"],
  [Scale, "RiRiScales3Line"],
  [CalendarDays, "FaFaRegCalendarAlt"],
  [Medal, "FaFaMedal"],
  [BarChart3, "GoGoGraph"],
]);

function NavIcon({
  icon: Icon,
  people,
}: {
  icon: typeof Users;
  people: boolean;
}) {
  const asset = people ? "HiHiOutlineUser" : navIcons.get(Icon);
  return asset ? (
    <img width={18} height={18} alt="" src={`/joonbi/${asset}.svg`} />
  ) : (
    <Icon aria-hidden="true" strokeWidth={1.75} />
  );
}

export function Organizer({
  events,
  name,
  role,
  contingent,
  notifications,
  impersonating,
  children,
}: {
  events: EventOption[];
  name: string;
  role: UserRole;
  contingent?: { name: string; location?: string; status?: string };
  impersonating?: boolean;
  notifications: { id: string; href: string | null; titleId: string; titleEn: string; bodyId: string; bodyEn: string }[];
  children: React.ReactNode;
}) {
  const params = useSearchParams(),
    path = usePathname(),
    router = useRouter();
  const event = events.find((e) => e.id === params.get("event")) ?? events[0],
    id = event?.id ?? "";
  const [mini, setMini] = useState(false),
    [showSearch, setShowSearch] = useState(false),
    [mobile, setMobile] = useState(false),
    [menu, setMenu] = useState(""),
    [dark, setDark] = useState(false),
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
    manager = role === "ADMIN";
  const { locale, toggle: language, t } = useLocale();
  const english = locale === "en";
  const href = (route: string) =>
    team || !id
      ? route
      : route + (route.includes("?") ? "&" : "?") + "event=" + id;
  const home = team ? "/dashboard" : "/admin";

  const groups: readonly NavGroup[] = team
    ? [
        [BarChart3, "Statistik & Data Tim", "Team Overview", home, []],
        [
          ClipboardList,
          "Pendaftaran",
          "Registration",
          "/dashboard/entries",
          [
            ["Kelas & Checkout", "Classes & Checkout", "/dashboard/entries"],
            [
              "Pembayaran & Tagihan",
              "Payments & Invoices",
              "/dashboard/invoices",
            ],
          ],
        ],
        [
          Users,
          "Atlet & Coach",
          "Athletes & Coaches",
          "/dashboard/athletes",
          [
            ["Data & Berkas Atlet", "Athletes & Docs", "/dashboard/athletes"],
            [
              "Data Coach & Official",
              "Coaches & Officials",
              "/dashboard/officials",
            ],
            [
              "Mutasi Atlet",
              "Athlete Transfers",
              "/dashboard/athletes?tab=transfer",
            ],
          ],
        ],
        [
          CalendarDays,
          "Pertandingan",
          "Matches",
          "/dashboard/schedule",
          [
            [
              "Jadwal Pertandingan Tim",
              "Team Match Schedule",
              "/dashboard/schedule",
            ],
          ],
        ],
        [Users, "Profil Kontingen", "Team Profile", "/dashboard/profile", []],
      ]
    : [
        [LayoutDashboard, "Dashboard", "Dashboard", home, []],
        ...(manager
          ? ([
              [
                Users,
                "Users Management",
                "Users Management",
                "/admin/users",
                [],
              ],
              [
                Activity,
                "Audit & Log JSON",
                "Audit & JSON Logs",
                "/admin/logs",
                [],
              ],
            ] as const)
          : []),
        ...(manager
          ? ([
              [
                Database,
                "Data Event",
                "Event Data",
                "/admin/setup",
                [
                  ["Pengaturan Event", "Event Setup", "/admin/setup?view=list"],
                  [
                    "Pengaturan Surat",
                    "Letter Templates",
                    "/admin/templates/surat?view=list",
                  ],
                  [
                    "Pengaturan Piagam & ID Card",
                    "Certificates & ID Cards",
                    "/admin/templates/piagam?view=list",
                  ],
                  [
                    "Kelas Pertandingan",
                    "Competition Classes",
                    "/admin/classes",
                  ],
                ],
              ],
            ] as const)
          : []),
        [
          ClipboardList,
          "Pendaftaran",
          "Registration",
          "/admin/payments",
          [
            ["Kontingen & Tim", "Contingents & Teams", "/admin?view=teams"],
            ["Pembayaran & Revisi", "Payments & Revisions", "/admin/payments"],
          ],
        ],
        [
          Users,
          "Atlet & Coach",
          "Athletes & Staff",
          "/admin/athletes",
          [
            ["Data & Berkas Atlet", "Athletes & Docs", "/admin/athletes"],
            ...(manager
              ? ([
                  [
                    "Pelatih & Ofisial",
                    "Coaches & Officials",
                    "/admin/live?tab=official",
                  ],
                ] as const)
              : []),
          ],
        ],
        [
          Scale,
          "Timbang Badan",
          "Weigh-In",
          "/admin/weigh-in",
          [
            [
              "Meja & Impor Timbang",
              "Weigh-In Desk & Import",
              "/admin/weigh-in",
            ],
            [
              "Log & Koreksi Jadwal",
              "Import Logs & Schedule",
              "/admin/live?tab=weigh",
            ],
            ["Random Weigh-In", "Random Weigh-In", "/admin/weigh-in/random"],
            ...(manager
              ? ([
                  [
                    "Pengaturan Timbang Badan",
                    "Class Weigh-In Schedule",
                    "/admin/weigh-in/schedule",
                  ],
                ] as const)
              : []),
          ],
        ],
        [
          CalendarDays,
          "Pertandingan",
          "Matches",
          "/admin/schedule",
          [
            ["Jadwal Pertandingan", "Match Schedule", "/admin/schedule"],
            ["Antrian Pertandingan", "Arena Display", "/admin/live?tab=arena"],
          ],
        ],
        [Medal, "Hasil & Publikasi", "Results & Publish", "/admin/results", []],
        [
          BarChart3,
          "Laporan",
          "Reports",
          "/admin/live?tab=report",
          [
            ["Klasemen Kontingen", "Team Standings", "/admin/live?tab=report"],
            [
              "Laporan Kemenangan",
              "Match Win Report",
              "/admin/live?tab=report&filter=wins",
            ],
            [
              "Cetak Piagam",
              "Winner Certificates",
              "/admin/live?tab=certificate",
            ],
          ],
        ],
      ];

  // Sebelum pembayaran kontingen disetujui, menu ini belum bisa dibuka.
  const barred = (route: string) =>
    team &&
    !!contingent?.status &&
    contingent.status !== "UNLOCKED" &&
    /^\/dashboard\/(athletes|entries|officials|schedule)/.test(route);

  const tab = params.get("tab");
  const view = params.get("view");
  const current =
    path +
    (path === "/admin/live"
      ? `?tab=${team ? "transfer" : tab || "match"}${tab === "report" && params.get("filter") === "wins" ? "&filter=wins" : ""}`
      : (path === "/admin" ||
            path === "/admin/setup" ||
            path.startsWith("/admin/templates/")) &&
          view
        ? `?view=${view}`
        : path === "/dashboard/athletes" && tab === "transfer"
          ? "?tab=transfer"
          : "");

  const currentItem = groups
    .flatMap((group) => group[4])
    .find((item) => item[2] === current);
  const currentGroup = groups.find((group) => group[3] === current);
  const pageName = currentItem
    ? t(currentItem[0], currentItem[1])
    : currentGroup
      ? t(currentGroup[1], currentGroup[2])
      : (event?.name ?? contingent?.name);
  const toggle = (v: string) => setMenu(menu === v ? "" : v);
  const theme = () => {
    localStorage.theme = dark ? "light" : "dark";
    setDark(!dark);
  };

  const pastDeadline = Boolean(event?.expires && Number(event.expires) <= now);
  const suUnlockedActive = Boolean(
    pastDeadline &&
    event?.unlockedExpires &&
    Number(event.unlockedExpires) > now,
  );
  const locked = pastDeadline && !suUnlockedActive;
  const warningSoon = Boolean(
    !pastDeadline &&
    (!event?.expires || Number(event.expires) - now < 86400000),
  );

  useEffect(() => {
    const targetMs = suUnlockedActive
      ? Number(event?.unlockedExpires)
      : Number(event?.expires);
    if (!targetMs) return;
    const ms = targetMs - Date.now();
    if (ms <= 0 || ms > 2147483000) return;
    const timer = setTimeout(() => {
      setNow(Date.now());
      router.refresh();
    }, ms + 120);
    return () => clearTimeout(timer);
  }, [event?.expires, event?.unlockedExpires, suUnlockedActive, router]);

  const statusText = locked
    ? t("Terkunci (H+1)", "Locked (D+1)")
    : suUnlockedActive
      ? t("Dibuka sementara (SU)", "Temporarily Unlocked (SU)")
      : warningSoon
        ? t("Segera dikunci (H+1)", "Locking Soon (D+1)")
        : t("Kunci otomatis H+1", "Auto-lock D+1");

  const alertCount =
    Number(event?.payments || 0) +
    Number(event?.documents || 0) +
    Number(event?.transfers || 0) +
    (warningSoon ? 1 : 0);

  const currentTabParam = path === "/admin/live" ? tab || "match" : "match";

  const search = !team && event && (
    <form action="/admin" role="search" className="global-search">
      <img alt="" width={18} height={18} src="/joonbi/Icon.svg" />
      <input type="hidden" name="event" value={id} />
      <input
        type="search"
        name="q"
        defaultValue={path === "/admin" && !view ? (params.get("q") ?? "") : ""}
        required
        aria-label={t("Cari dalam event", "Search active event")}
        placeholder={t(
          "Cari atlet, kontingen, tagihan, partai…",
          "Search athletes, teams, invoices, matches…",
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
      <a href="#content" className="skip-link">
        {t("Lewati ke konten utama", "Skip to main content")}
      </a>
      {mobile && (
        <button
          type="button"
          className="shade"
          aria-label={t("Tutup menu", "Close menu")}
          tabIndex={-1}
          onClick={closeNavigation}
        />
      )}
      <aside
        id="workspace-navigation"
        aria-label={t("Navigasi utama", "Primary navigation")}
      >
        <div className="brand">
          <span aria-hidden="true">
            {name.slice(0, 2).toUpperCase()}
          </span>
          <div className="brand-copy">
            <b>{name}</b>
            <small>
              {team
                ? t("Portal Kontingen", "Team Portal")
                : role.replace("_", " ")}
            </small>
          </div>
          <button
            type="button"
            aria-label={t("Tutup navigasi", "Close navigation")}
            className="mobile-only icon-btn"
            ref={closeButton}
            onClick={closeNavigation}
          >
            <X />
          </button>
        </div>

        {team ? (
          <div className="picker">
            <span>{t("KONTINGEN AKTIF", "ACTIVE TEAM")}</span>
            <p className="picker-title">{contingent?.name || name}</p>
            {contingent?.location && (
              <p className="muted text-sm">{contingent.location}</p>
            )}
          </div>
        ) : (
          event && (
            <>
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
                    router.push(
                      `${path.startsWith("/admin/athletes/") ? "/admin/athletes" : path}?${next}`,
                    );
                  }}
                >
                  {events.map((e) => (
                    <option value={e.id} key={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
                <div className="picker-meta">
                  <span
                    className={
                      "badge " +
                      (locked
                        ? "badge-danger"
                        : suUnlockedActive || warningSoon
                          ? "badge-warn"
                          : "badge-ok")
                    }
                  >
                    {locked
                      ? t("Terkunci", "Locked")
                      : event.registrationOpen === false
                        ? t("Pendaftaran Tutup", "Reg. Closed")
                        : t("Aktif", "Active")}
                  </span>
                  <span className="muted">{event.zone}</span>
                </div>
              </label>
              <button
                type="button"
                className="mini-event-pill"
                title={`${t("Event aktif", "Active event")}: ${event.name}`}
                onClick={() => {
                  setMini(false);
                  localStorage.compact = "no";
                }}
              >
                <span>{(event.name.trim()[0] || "E").toUpperCase()}</span>
                <ChevronDown aria-hidden="true" className="mini-caret" />
              </button>
            </>
          )
        )}

        <nav aria-label={t("Menu ruang kerja", "Workspace menu")}>
          {groups.map(([Icon, indo, en, route, items]) => {
            const title = t(indo, en),
              active =
                current === route ||
                items.some((x) => x[2] === current) ||
                (route === "/admin/athletes" &&
                  path.startsWith("/admin/athletes/"));
            if (items.length ? items.every((x) => barred(x[2])) : barred(route)) {
              return (
                <div
                  className="nav-locked"
                  key={route}
                  aria-disabled="true"
                  title={title}
                >
                  <NavIcon icon={Icon} people={indo.startsWith("Atlet")} />
                  <span>{title}</span>
                  <Lock aria-hidden="true" className="nav-lock-icon" />
                  <span className="sr-only">{t("Terkunci", "Locked")}</span>
                </div>
              );
            }
            if (!items.length) {
              return (
                <Link
                  key={route}
                  title={title}
                  className={active ? "selected" : ""}
                  aria-current={current === route ? "page" : undefined}
                  href={href(route)}
                >
                  <NavIcon icon={Icon} people={indo.startsWith("Atlet")} />
                  <span>{title}</span>
                </Link>
              );
            }
            return (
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
                  <NavIcon icon={Icon} people={indo.startsWith("Atlet")} />
                  <span>{title}</span>
                  <ChevronDown aria-hidden="true" />
                </summary>
                <div className="subnav">
                  <div className="flyout-head" aria-hidden="true">
                    {title}
                  </div>
                  {items
                    .filter((x) => !barred(x[2]))
                    .map(([a, b, r]) => (
                      <Link
                        key={r}
                        href={href(r)}
                        aria-current={current === r ? "page" : undefined}
                      >
                        {t(a, b)}
                      </Link>
                    ))}
                </div>
              </details>
            );
          })}
        </nav>
        <form action={logoutAction} className="rail-logout">
          <button aria-label="Logout">
            <img
              alt=""
              width="24"
              height="24"
              src="/joonbi/MdMdOutlineLogout.svg"
            />
            <span>Logout</span>
          </button>
        </form>
      </aside>

      <header>
        <button
          type="button"
          className="desktop topbar-btn"
          aria-label={t("Ciutkan atau perluas sidebar", "Toggle sidebar")}
          aria-expanded={!mini}
          title={
            mini
              ? t("Perluas sidebar", "Expand sidebar")
              : t("Ciutkan sidebar", "Collapse sidebar")
          }
          onClick={() => {
            localStorage.compact = mini ? "no" : "yes";
            setMini(!mini);
          }}
        >
          <img
            alt=""
            width="24"
            height="24"
            src="/joonbi/BsBsLayoutSidebar.svg"
          />
        </button>
        <button
          type="button"
          className="mobile-only topbar-btn"
          aria-label={t("Buka navigasi", "Open navigation")}
          aria-expanded={mobile}
          aria-controls="workspace-navigation"
          ref={mobileButton}
          onClick={() => setMobile(!mobile)}
        >
          <Menu aria-hidden="true" />
        </button>

        <div className="header-event">
          <strong title={pageName}>{pageName}</strong>
        </div>

        {search}

        {search && (
          <button
            className="mobile-search"
            aria-label="Cari dalam event"
            aria-expanded={showSearch}
            onClick={() => setShowSearch(!showSearch)}
          >
            <img alt="" width={18} height={18} src="/joonbi/Icon.svg" />
          </button>
        )}
        <div className="topbar-actions">
          <button
            type="button"
            className="topbar-btn"
            onClick={theme}
            aria-label={
              dark
                ? t("Beralih ke tema terang", "Switch to light theme")
                : t("Beralih ke tema gelap", "Switch to dark theme")
            }
            title={
              dark
                ? t("Tema: Gelap", "Theme: Dark")
                : t("Tema: Terang", "Theme: Light")
            }
          >
            {dark ? (
              <Sun aria-hidden="true" />
            ) : (
              <img
                alt=""
                width={18}
                height={18}
                src="/joonbi/MdMdOutlineDarkMode.svg"
              />
            )}
          </button>

          <button
            type="button"
            className="topbar-btn lang-btn"
            onClick={language}
            aria-label={t(
              "Ganti bahasa navigasi",
              "Toggle navigation language",
            )}
            title={t("Bahasa navigasi", "Navigation language")}
          >
            <img alt="" width={18} height={18} src="/joonbi/HiHiGlobe.svg" />
            <span>{english ? "EN" : "ID"}</span>
          </button>

          {(team || event) && (
            <button
              type="button"
              className="topbar-btn"
              aria-label={t(
                "Notifikasi operasional",
                "Operational notifications",
              )}
              aria-expanded={menu === "alerts"}
              ref={alertsButton}
              onClick={() => toggle("alerts")}
            >
              <img
                alt=""
                width="24"
                height="24"
                src="/joonbi/MdMdNotificationsNone.svg"
              />
              {(alertCount > 0 || notifications.length > 0) && <i aria-hidden="true" />}
            </button>
          )}

          <button
            type="button"
            className="profile"
            aria-label={t("Profil & akun", "Profile & account")}
            aria-expanded={menu === "profile"}
            ref={profileButton}
            onClick={() => toggle("profile")}
          >
            {name.slice(0, 1).toUpperCase()}
          </button>
        </div>

        {menu && (
          <div
            className="popup"
            role="dialog"
            aria-label={
              menu === "alerts"
                ? t("Notifikasi", "Notifications")
                : t("Profil", "Profile")
            }
          >
            {menu === "alerts" ? (
              <>
                <div className="popup-head">
                  <b>{t("Antrean & penguncian", "Queue & lock status")}</b>
                  <span className="muted text-sm">{event?.name}</span>
                </div>
                {notifications.map((item) => (
                  <Link key={item.id} href={item.href ?? home} className="!grid gap-1">
                    <strong>{t(item.titleId, item.titleEn)}</strong>
                    <span className="muted text-xs">{t(item.bodyId, item.bodyEn)}</span>
                  </Link>
                ))}
                {team && notifications.length === 0 && <p className="popup-foot muted">{t("Belum ada notifikasi.", "No notifications yet.")}</p>}
                {!team && <>
                <Link
                  href={href("/admin/payments?status=WAITING_CONFIRMATION")}
                >
                  <span>
                    {t(
                      "Pembayaran menunggu validasi",
                      "Payments awaiting validation",
                    )}
                  </span>
                  <span className="badge badge-warn">
                    {event?.payments ?? 0}
                  </span>
                </Link>
                <Link href={href("/admin/athletes?status=PENDING")}>
                  <span>
                    {t(
                      "Berkas atlet perlu diperiksa",
                      "Athlete docs pending review",
                    )}
                  </span>
                  <span className="badge badge-warn">
                    {event?.documents ?? 0}
                  </span>
                </Link>
                <Link href={href("/admin/athletes?tab=transfer")}>
                  <span>
                    {t("Permintaan mutasi aktif", "Active transfer requests")}
                  </span>
                  <span className="badge badge-neutral">
                    {event?.transfers ?? 0}
                  </span>
                </Link>
                <div className="popup-foot">
                  <strong>{statusText}</strong>
                  <span>
                    {event?.deadline
                      ? `${event.deadline} (${event.zone})`
                      : t(
                          "Hari terakhir belum diatur",
                          "Final day not configured",
                        )}
                  </span>
                </div>
                </>}
              </>
            ) : (
              <>
                <div className="popup-head">
                  <b>{name}</b>
                  <span className="badge badge-neutral">
                    {
                      {
                        ADMIN: "Admin",
                        PANITIA: "Panitia Operasional",
                        KONTINGEN: "Manajer Kontingen",
                      }[role]
                    }
                  </span>
                </div>
                <button type="button" onClick={theme}>
                  {dark ? (
                    <Sun aria-hidden="true" />
                  ) : (
                    <Moon aria-hidden="true" />
                  )}{" "}
                  {t("Tema tampilan", "Display theme")} ·{" "}
                  {dark ? t("Gelap", "Dark") : t("Terang", "Light")}
                </button>
                <button type="button" onClick={language}>
                  <Globe2 aria-hidden="true" />{" "}
                  {t("Bahasa navigasi", "Navigation language")} ·{" "}
                  {english ? "English" : "Indonesia"}
                </button>
                <form action={logoutAction}>
                  <button type="submit" className="danger-link">
                    <LogOut aria-hidden="true" /> {t("Keluar sesi", "Sign out")}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </header>

      <main id="content" tabIndex={-1} onClick={() => menu && setMenu("")}>
        <div className={showSearch ? "mobile-only search-open" : "mobile-only"}>
          {search}
        </div>

        {event && (locked || warningSoon || suUnlockedActive) && (
          <div
            role="status"
            className={
              "lockline " +
              (locked
                ? "closed"
                : suUnlockedActive || warningSoon
                  ? "soon"
                  : "open")
            }
          >
            <div className="lockline-info">
              {locked ? (
                <Lock aria-hidden="true" />
              ) : suUnlockedActive || warningSoon ? (
                <AlertTriangle aria-hidden="true" />
              ) : (
                <CalendarDays aria-hidden="true" />
              )}
              <div>
                <strong>{event.name}</strong>
                <span className="lockline-sep">·</span>
                <span>
                  {statusText}:{" "}
                  <b>
                    {event.deadline ||
                      t(
                        "Hari pertandingan terakhir belum diatur",
                        "Final competition day not configured",
                      )}
                  </b>{" "}
                  ({event.zone})
                </span>
                {suUnlockedActive && event.unlockedUntil && (
                  <span className="lockline-sub">
                    {" "}
                    — {t("Berlaku s/d", "Open until")} {event.unlockedUntil} (
                    {event.zone})
                  </span>
                )}
                {locked && !manager && (
                  <span className="lockline-sub">
                    {" "}
                    —{" "}
                    {t(
                      "Data hasil, pendaftaran, dan atlet telah dikunci. Hubungi Admin untuk koreksi resmi.",
                      "Results, registrations, and athlete records are locked. Contact Admin for audited amendments.",
                    )}
                  </span>
                )}
              </div>
            </div>

            <div className="lockline-actions">
              {manager && pastDeadline && (
                <details className="su-lock-popover">
                  <summary>
                    {suUnlockedActive ? (
                      <>
                        <Lock aria-hidden="true" />{" "}
                        {t("Kunci Kembali", "Re-lock Event")}
                      </>
                    ) : (
                      <>
                        <LockOpen aria-hidden="true" />{" "}
                        {t("Override Kunci Admin", "Admin Lock Override")}
                      </>
                    )}
                  </summary>
                  <form action={operate} className="su-lock-form">
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="tab" value={currentTabParam} />
                    <input
                      type="hidden"
                      name="action"
                      value={suUnlockedActive ? "relock" : "unlock"}
                    />
                    {!suUnlockedActive && (
                      <label>
                        {t("Durasi buka sementara", "Temporary unlock window")}
                        <select name="hours" defaultValue="2">
                          <option value="1">1 {t("jam", "hour")}</option>
                          <option value="2">2 {t("jam", "hours")}</option>
                          <option value="6">6 {t("jam", "hours")}</option>
                          <option value="24">24 {t("jam", "hours")}</option>
                        </select>
                      </label>
                    )}
                    <label>
                      {t(
                        "Alasan audit Admin (wajib)",
                        "Admin audit reason (required)",
                      )}
                      <input
                        name="reason"
                        required
                        placeholder={t(
                          "Contoh: Koreksi berita acara dewan wasit…",
                          "e.g. Official referee Jury amendment…",
                        )}
                      />
                    </label>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        name="confirm"
                        value="yes"
                        required
                      />
                      <span>
                        {t(
                          "Catat override kunci ini di riwayat audit",
                          "Record this lock override in audit trail",
                        )}
                      </span>
                    </label>
                    <button
                      type="submit"
                      className={suUnlockedActive ? "btn-danger" : "primary"}
                    >
                      {suUnlockedActive
                        ? t("Kunci Sekarang", "Lock Immediately")
                        : t("Buka Kunci Sementara", "Unlock Temporarily")}
                    </button>
                  </form>
                </details>
              )}
              {manager && (
                <Link href={href("/admin/setup")}>
                  {t("Pengaturan Event", "Event Setup")}
                </Link>
              )}
            </div>
          </div>
        )}

        {impersonating && <div className="alert-warn mb-4 flex flex-wrap items-center justify-between gap-2" role="status">
          <span>{t("Sesi penyamaran aktif untuk", "Impersonation active for")} {name}</span>
          <form action={stopImpersonation}><button type="submit" className="btn-secondary">{t("Kembali ke Akun Admin", "Return to Admin Account")}</button></form>
        </div>}
        {children}
      </main>
    </div>
  );
}
