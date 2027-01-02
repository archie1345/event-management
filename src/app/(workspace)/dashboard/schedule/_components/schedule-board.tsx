"use client";

import Link from "next/link";
import { useState } from "react";
import type { TeamMatch } from "@/lib/team-schedule";
import { Tag } from "../../_components/tag";
import { TeamHeader } from "../../_components/team-header";
import {
  TeamRecords,
  type TeamColumn,
  type TeamFilter,
} from "../../_components/team-records";

const STATUS = {
  DONE: ["ok", "Done"],
  SET: ["ok", "Set"],
  DRAFT: ["idle", "Draft"],
} as const;

const ZONES: Record<string, string> = {
  "Asia/Jakarta": "WIB",
  "Asia/Pontianak": "WIB",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
};

const cornerName = (m: TeamMatch) => (m.corner === "BLUE" ? "Biru" : "Merah");

const columns: TeamColumn<TeamMatch>[] = [
  {
    label: "Partai",
    sort: (m) => m.number,
    cell: (m) => <strong>{m.number}</strong>,
  },
  {
    label: "Jam & Arena",
    sort: (m) => `${m.day}${m.time}${m.arena}`,
    cell: (m) => `${m.time || "Belum diatur"} · Arena ${m.arena}`,
  },
  {
    label: "Atlet Tim & Sudut · Atlet ID",
    sort: (m) => m.ours,
    cell: (m) => (
      <span className={m.corner === "BLUE" ? "corner-blue" : "corner-red"}>
        <strong>
          {m.ours} ({cornerName(m)})
        </strong>
        <small>{m.oursIds}</small>
      </span>
    ),
  },
  {
    label: "Kelas & Babak",
    sort: (m) => m.classLabel,
    cell: (m) => `${m.classLabel} · ${m.round}`,
  },
  {
    label: "Lawan · Atlet ID",
    sort: (m) => m.rival,
    cell: (m) => (
      <span className="muted">
        {m.rival ? `${m.rival} (${m.rivalTeam})` : "Menunggu lawan"}
        {m.rivalIds && <small>{m.rivalIds}</small>}
      </span>
    ),
  },
  {
    label: "Status",
    sort: (m) => m.status,
    cell: (m) => <Tag tone={STATUS[m.status][0]}>{STATUS[m.status][1]}</Tag>,
  },
];

export function ScheduleBoard({
  matches,
  days,
  today,
  zone,
  team,
  eventId,
  initialQuery,
}: {
  matches: TeamMatch[];
  days: { day: string; label: string }[];
  today: string;
  zone: string;
  team: string;
  eventId: string;
  initialQuery: string;
}) {
  const [day, setDay] = useState("");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const shown = day ? matches.filter((m) => m.day === day) : matches;
  const next = matches.find((m) => m.status === "SET" && m.day >= today);
  const chosen = matches.filter((m) => picked.has(m.id));
  const filters: TeamFilter<TeamMatch>[] = [
    {
      label: "Arena",
      options: Array.from(new Set(matches.map((m) => m.arena)))
        .sort()
        .map((arena) => [arena, `Arena ${arena}`] as const),
      match: (m, value) => m.arena === value,
    },
    {
      label: "Status",
      options: Object.entries(STATUS).map(
        ([value, [, label]]) => [value, label] as const,
      ),
      match: (m, value) => m.status === value,
    },
  ];

  return (
    <div className="team-page">
      <TeamHeader
        title="Jadwal & Urutan Pertandingan Tim"
        description={`Pantau jadwal tanding dan antrian live partai atlet ${team} di setiap arena.`}
      >
        <a
          className="primary"
          href={`/api/team/schedule${chosen.length ? `?ids=${chosen.map((m) => m.id).join(",")}` : ""}`}
        >
          Unduh Jadwal Tim (PDF)
        </a>
      </TeamHeader>

      {next && (
        <section className="team-card inspection">
          <div>
            <p>
              {next.day === today
                ? "Panggilan Inspection Desk"
                : "Partai Berikutnya"}{" "}
              · Partai {next.number} (Arena {next.arena})
            </p>
            <strong>
              {next.ours} (Sudut {cornerName(next)}) · {next.classLabel}{" "}
              {next.round} ·{" "}
              {next.day !== today &&
                `${days.find((d) => d.day === next.day)?.label}, `}
              Estimasi {next.time} {ZONES[zone] ?? zone}
            </strong>
          </div>
          <Tag tone="ok">Set</Tag>
        </section>
      )}

      <div className="day-pills" role="group" aria-label="Hari pertandingan">
        <button type="button" aria-pressed={!day} onClick={() => setDay("")}>
          Partai Tim Saya ({matches.length})
        </button>
        {days.map((d, i) => (
          <button
            key={d.day}
            type="button"
            aria-pressed={day === d.day}
            onClick={() => setDay(d.day)}
          >
            Hari {i + 1} · {d.label}
          </button>
        ))}
        <Link href={`/jadwal?event=${eventId}`}>Urutan Arena Live</Link>
      </div>

      <TeamRecords
        key={day}
        rows={shown}
        rowKey={(m) => m.id}
        columns={columns}
        filters={filters}
        initialQuery={initialQuery}
        search={(m) =>
          [
            m.number,
            `arena ${m.arena}`,
            m.time,
            m.classLabel,
            m.round,
            m.ours,
            m.oursIds,
            m.rival,
            m.rivalTeam,
            m.rivalIds,
          ].join(" ")
        }
        empty="Belum ada jadwal pertandingan untuk tim Anda."
        selection={{
          selected: picked,
          onChange: setPicked,
          keyOf: (m) => m.id,
          label: (m) => `partai ${m.number}`,
          quiet: true,
        }}
      />
    </div>
  );
}
