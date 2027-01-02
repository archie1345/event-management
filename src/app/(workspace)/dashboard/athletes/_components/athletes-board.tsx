"use client";

import { useRef, useState } from "react";
import { InfoBanner } from "@/components/ui";
import { athleteCode } from "@/lib/officials";
import {
  formatRupiah,
  matchCompetitionClassQuery,
  type CompetitionClassDTO,
} from "@/lib/taekwondo";
import { Tag } from "../../_components/tag";
import { TeamHeader } from "../../_components/team-header";
import {
  TeamRecords,
  type TeamColumn,
  type TeamFilter,
} from "../../_components/team-records";
import {
  AddAthleteModal,
  AthleteFilesModal,
  CheckoutModal,
  EditAthleteModal,
  EnrollModal,
  RevisionModal,
  type TeamAthlete,
  type TeamEntry,
} from "./athlete-modals";

type Row = { athlete: TeamAthlete; entry: TeamEntry | null; editable: boolean };

type Open =
  | { kind: "add"; classId?: string }
  | { kind: "enroll"; classId?: string; athleteId?: string }
  | { kind: "checkout" }
  | { kind: "edit" | "files"; athlete: TeamAthlete }
  | { kind: "revise"; entry: TeamEntry };

const fileCount = (ath: TeamAthlete) =>
  [ath.photoKey, ath.identityDocKey, ath.beltCertKey].filter(Boolean).length;

const payment = (entry: TeamEntry | null) =>
  entry?.status === "PAID_LOCKED"
    ? "Lunas"
    : entry?.status === "DISQUALIFIED"
      ? "Diskualifikasi"
      : "Belum Lunas";

const filters: TeamFilter<Row>[] = [
  {
    label: "Pembayaran",
    options: [
      ["PAID_LOCKED", "Lunas"],
      ["AWAITING_PAYMENT", "Menunggu pembayaran"],
      ["DRAFT", "Draft"],
      ["NONE", "Belum pilih kelas"],
    ],
    match: (row, value) => (row.entry?.status ?? "NONE") === value,
  },
  {
    label: "Berkas Atlet",
    options: [
      ["INCOMPLETE", "Belum lengkap"],
      ["PENDING", "Perlu verifikasi"],
      ["VERIFIED", "Diverifikasi"],
      ["REJECTED", "Ditolak"],
    ],
    match: (row, value) => row.athlete.docStatus === value,
  },
];

export function AthletesBoard({
  athletes,
  entries,
  classes,
  revisionFee,
  open: registrationOpen,
  initialQuery,
}: {
  athletes: TeamAthlete[];
  entries: TeamEntry[];
  classes: CompetitionClassDTO[];
  revisionFee: number;
  open: boolean;
  initialQuery: string;
}) {
  const [modal, setModal] = useState<Open | null>(null);
  const [notice, setNotice] = useState("");
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [classQuery, setClassQuery] = useState("");
  const [searched, setSearched] = useState(false);
  const classInput = useRef<HTMLInputElement>(null);

  const rows: Row[] = athletes.flatMap((athlete) => {
    const own = entries.filter((e) => e.athleteIds.includes(athlete.id));
    const editable =
      registrationOpen &&
      athlete.docStatus !== "VERIFIED" &&
      own.every((e) => e.status === "DRAFT" || e.status === "AWAITING_PAYMENT");
    return (own.length ? own : [null]).map((entry) => ({
      athlete,
      entry,
      editable,
    }));
  });

  const drafts = entries.filter((e) => e.status === "DRAFT");
  const selected = new Set(
    drafts.map((e) => e.id).filter((id) => !skipped.has(id)),
  );
  // Tanpa pilihan, tombol checkout memproses semua draft.
  const batch = drafts.filter((e) => !selected.size || selected.has(e.id));

  const found =
    searched && classQuery.trim()
      ? classes.filter((cls) => matchCompetitionClassQuery(cls, classQuery))
      : null;

  const columns: TeamColumn<Row>[] = [
    {
      label: "Atlet ID",
      sort: ({ athlete }) => athleteCode(athlete.id),
      cell: ({ athlete }) => (
        <strong className="whitespace-nowrap">
          {athleteCode(athlete.id)}
        </strong>
      ),
    },
    {
      label: "Nama Atlet",
      sort: ({ athlete }) => athlete.fullName,
      cell: ({ athlete }) => <strong>{athlete.fullName}</strong>,
    },
    {
      label: "Kelas Pertandingan",
      sort: ({ entry }) => entry?.classLabel ?? "",
      cell: ({ athlete, entry }) =>
        entry ? (
          <>
            {entry.classLabel}
            {entry.teamName && <small>Regu: {entry.teamName}</small>}
          </>
        ) : registrationOpen ? (
          <button
            type="button"
            className="link-button"
            onClick={() => setModal({ kind: "enroll", athleteId: athlete.id })}
          >
            Pilih kelas
          </button>
        ) : (
          "Belum pilih kelas"
        ),
    },
    {
      label: "Berkas Atlet",
      sort: ({ athlete }) => String(fileCount(athlete)),
      cell: ({ athlete }) => {
        const count = fileCount(athlete);
        const rejected = athlete.docStatus === "REJECTED";
        return (
          <button
            type="button"
            className="tag-button"
            title="Lihat berkas"
            onClick={() => setModal({ kind: "files", athlete })}
          >
            <Tag
              tone={
                rejected || !count ? "bad" : count === 3 ? "ok" : "wait"
              }
            >
              {rejected
                ? "Ditolak"
                : count === 3
                  ? "file available"
                  : count
                    ? `${count} dari 3 file`
                    : "No available file"}
            </Tag>
          </button>
        );
      },
    },
    {
      label: "Pembayaran",
      sort: ({ entry }) => payment(entry),
      cell: ({ entry }) => (
        <Tag tone={entry?.status === "PAID_LOCKED" ? "ok" : "bad"}>
          {payment(entry)}
        </Tag>
      ),
    },
    {
      label: "Aksi",
      cell: ({ athlete, entry, editable }) => {
        if (entry?.status === "PAID_LOCKED")
          return entry.revising ? (
            <Tag tone="wait">Pindah Kelas Diproses</Tag>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setModal({ kind: "revise", entry })}
            >
              Ajukan Pindah Kelas
            </button>
          );
        const edit = editable && fileCount(athlete) > 0;
        return (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setModal({ kind: edit ? "edit" : "files", athlete })}
          >
            {edit
              ? "Edit / Lengkapi"
              : athlete.docStatus === "VERIFIED"
                ? "Lihat Berkas"
                : "Unggah Berkas"}
          </button>
        );
      },
    },
  ];

  const close = () => setModal(null);
  const done = (message: string) => {
    setNotice(message);
    setModal(null);
  };
  const names = (entry: TeamEntry) =>
    athletes
      .filter((a) => entry.athleteIds.includes(a.id))
      .map((a) => a.fullName)
      .join(", ");

  return (
    <div className="team-page">
      <TeamHeader
        title="Data & Berkas Atlet"
        description="Daftarkan atlet, cari kelas instan (Smart Search), unggah berkas, dan checkout nomor pertandingan secara batch."
      >
        <button
          type="button"
          className="btn-secondary"
          disabled={!drafts.length || !registrationOpen}
          onClick={() => setModal({ kind: "checkout" })}
        >
          Checkout Batch ({batch.length} Draft)
        </button>
        <button
          type="button"
          className="primary"
          disabled={!registrationOpen}
          onClick={() => setModal({ kind: "add" })}
        >
          + Tambah Atlet
        </button>
      </TeamHeader>

      {!registrationOpen && (
        <InfoBanner tone="warning">
          Pendaftaran sedang ditutup. Hubungi panitia untuk menambah atau
          mengubah atlet.
        </InfoBanner>
      )}
      {notice && (
        <InfoBanner tone="success" role="status">
          {notice}
        </InfoBanner>
      )}

      <section className="team-card class-search">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSearched(true);
            if (!classQuery.trim()) classInput.current?.focus();
          }}
        >
          <label htmlFor="class-search">Smart Search Kelas Instan</label>
          <div>
            <input
              id="class-search"
              ref={classInput}
              type="search"
              autoComplete="off"
              value={classQuery}
              placeholder="Ketik langsung: kyorugi prestasi cadet M-45 atau freestyle pair..."
              onChange={(event) => {
                setClassQuery(event.target.value);
                setSearched(false);
              }}
            />
            <button type="submit">Cari Kelas</button>
          </div>
        </form>
        {found && (
          <div className="class-results" role="status">
            <p className="muted">
              {found.length
                ? `${found.length} kelas ditemukan${found.length > 12 ? ", menampilkan 12 teratas" : ""}`
                : "Tidak ada kelas yang sesuai. Coba kata kunci lain."}
            </p>
            {found.slice(0, 12).map((cls) => (
              <div key={cls.id} className="doc-row">
                <div>
                  <strong>{cls.searchLabel}</strong>
                  <p>
                    {formatRupiah(cls.feeAmount)}
                    {cls.pricingUnit === "PER_ATHLETE" ? " per atlet" : ""} ·{" "}
                    {cls.minAthletes} atlet
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={!registrationOpen}
                  aria-label={`Daftarkan atlet ke ${cls.searchLabel}`}
                  onClick={() =>
                    setModal({
                      kind:
                        athletes.length || cls.minAthletes > 1
                          ? "enroll"
                          : "add",
                      classId: cls.id,
                    })
                  }
                >
                  Daftarkan Atlet
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <TeamRecords
        rows={rows}
        rowKey={({ athlete, entry }) => `${athlete.id}-${entry?.id ?? ""}`}
        columns={columns}
        filters={filters}
        initialQuery={initialQuery}
        search={({ athlete, entry }) =>
          [
            athleteCode(athlete.id),
            athlete.fullName,
            athlete.birthPlace,
            athlete.beltRank,
            entry?.classLabel,
            entry?.teamName,
            payment(entry),
          ].join(" ")
        }
        empty="Belum ada atlet terdaftar. Klik + Tambah Atlet untuk memulai."
        selection={{
          selected,
          onChange: (next) =>
            setSkipped(
              new Set(drafts.map((e) => e.id).filter((id) => !next.has(id))),
            ),
          keyOf: ({ entry }) => (entry?.status === "DRAFT" ? entry.id : null),
          label: ({ athlete, entry }) =>
            `${athlete.fullName} ${entry?.classLabel ?? ""}`,
        }}
      />

      {modal?.kind === "add" && (
        <AddAthleteModal
          classes={classes}
          classId={modal.classId}
          onClose={close}
          onDone={done}
        />
      )}
      {modal?.kind === "enroll" && (
        <EnrollModal
          athletes={athletes}
          classes={classes}
          classId={modal.classId}
          athleteId={modal.athleteId}
          onAdd={(classId) => setModal({ kind: "add", classId })}
          onClose={close}
          onDone={done}
        />
      )}
      {modal?.kind === "checkout" && (
        <CheckoutModal
          entries={batch}
          names={names}
          onClose={close}
          onDone={done}
        />
      )}
      {modal?.kind === "edit" && (
        <EditAthleteModal
          athlete={modal.athlete}
          onClose={close}
          onDone={done}
        />
      )}
      {modal?.kind === "files" && (
        <AthleteFilesModal
          athlete={modal.athlete}
          onClose={close}
          onDone={done}
        />
      )}
      {modal?.kind === "revise" && (
        <RevisionModal
          entry={modal.entry}
          athletes={athletes}
          classes={classes}
          fee={revisionFee}
          onClose={close}
          onDone={done}
        />
      )}
    </div>
  );
}
