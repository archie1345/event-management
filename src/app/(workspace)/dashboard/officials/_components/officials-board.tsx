"use client";

import { useRef, useState } from "react";
import {
  deleteOfficialAction,
  saveOfficialAction,
} from "@/actions/contingent-actions";
import { InfoBanner } from "@/components/ui";
import { needsLicence, normalDuty, OFFICIAL_DUTIES } from "@/lib/officials";
import { FileDrop } from "../../_components/file-drop";
import { ReviewTag, Tag } from "../../_components/tag";
import { TeamHeader } from "../../_components/team-header";
import { Field, TeamModal } from "../../_components/team-modal";
import {
  TeamRecords,
  type TeamColumn,
  type TeamFilter,
} from "../../_components/team-records";
import { useForm } from "../../_components/use-form";

export type TeamOfficial = {
  id: string;
  name: string;
  duty: string;
  phone: string | null;
  photo_key: string | null;
  cert_key: string | null;
  doc_status: string;
  doc_note: string | null;
};

const complete = (p: TeamOfficial) =>
  Boolean(p.photo_key && (p.cert_key || !needsLicence(p.duty)));
const cardReady = (p: TeamOfficial) =>
  p.doc_status === "VERIFIED" && Boolean(p.photo_key);

const filters: TeamFilter<TeamOfficial>[] = [
  {
    label: "Jabatan",
    options: OFFICIAL_DUTIES.map((duty) => [duty, duty] as const),
    match: (p, value) => normalDuty(p.duty) === value,
  },
  {
    label: "Status Verifikasi",
    options: [
      ["VERIFIED", "Diverifikasi"],
      ["PENDING", "Perlu verifikasi"],
      ["INCOMPLETE", "Berkas belum lengkap"],
      ["REJECTED", "Ditolak"],
    ],
    match: (p, value) => p.doc_status === value,
  },
];

type Close = { onClose: () => void; onDone: (message: string) => void };

function OfficialModal({
  person,
  onClose,
  onDone,
}: Close & { person?: TeamOfficial }) {
  const form = useForm(saveOfficialAction, onDone);
  const [duty, setDuty] = useState(person ? normalDuty(person.duty) : "Coach");
  return (
    <TeamModal
      title={
        person ? "Edit Coach / Official Tim" : "Tambah Coach / Official Tim"
      }
      submit={person ? "Simpan Perubahan" : "Simpan Coach"}
      form={form}
      onClose={onClose}
    >
      <input type="hidden" name="id" value={person?.id ?? ""} />
      {person?.doc_note && (
        <p className="alert-error">Catatan panitia: {person.doc_note}</p>
      )}
      <Field label="Nama Lengkap" required>
        <input
          name="name"
          required
          maxLength={120}
          defaultValue={person?.name}
        />
      </Field>
      <Field label="Jabatan" required>
        <select
          name="duty"
          value={duty}
          onChange={(event) => setDuty(event.target.value)}
        >
          {OFFICIAL_DUTIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </Field>
      <Field label="No. WhatsApp" required>
        <input
          name="phone"
          type="tel"
          required
          maxLength={22}
          defaultValue={person?.phone ?? ""}
          placeholder="0812-3456-7890"
        />
      </Field>
      <div className="team-files">
        <FileDrop
          name="photoFile"
          label="Pas Foto"
          accept="image/jpeg,image/png,image/webp"
          hint="JPG, PNG, atau WEBP · maks. 5 MB"
          current={person?.photo_key}
        />
        <FileDrop
          name="certFile"
          label={needsLicence(duty) ? "Lisensi Pelatih" : "Lisensi (opsional)"}
          accept="image/jpeg,image/png,image/webp,application/pdf"
          hint="JPG, PNG, atau PDF · maks. 5 MB"
          current={person?.cert_key}
        />
      </div>
      {person?.doc_status === "VERIFIED" && (
        <p className="muted">
          Mengubah nama, jabatan, atau berkas membuat data ini perlu
          diverifikasi ulang.
        </p>
      )}
    </TeamModal>
  );
}

function DeleteModal({
  person,
  onClose,
  onDone,
}: Close & { person: TeamOfficial }) {
  const form = useForm(deleteOfficialAction, onDone);
  return (
    <TeamModal
      title="Hapus Coach / Official"
      submit="Hapus"
      form={form}
      onClose={onClose}
    >
      <input type="hidden" name="id" value={person.id} />
      <p>
        Hapus <strong>{person.name}</strong> ({normalDuty(person.duty)}) dari
        tim? Data dan berkasnya tidak tampil lagi di kontingen Anda.
      </p>
    </TeamModal>
  );
}

function RowMenu({
  person,
  canDelete,
  onDelete,
}: {
  person: TeamOfficial;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const files = [
    ["Lihat Pas Foto", person.photo_key],
    ["Lihat Lisensi", person.cert_key],
  ] as const;
  return (
    <>
      <button
        type="button"
        className="icon-button"
        aria-label={`Menu ${person.name}`}
        aria-haspopup="menu"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const node = menu.current!;
          node.togglePopover();
          node.style.top = `${Math.min(box.bottom + 4, window.innerHeight - node.offsetHeight - 8)}px`;
          node.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - node.offsetWidth - 8))}px`;
        }}
      >
        <img alt="" width={24} height={24} src="/joonbi/more.svg" />
      </button>
      <div
        ref={menu}
        popover="auto"
        role="menu"
        className="row-menu"
        onClick={() => menu.current?.hidePopover()}
      >
        {cardReady(person) ? (
          <a role="menuitem" href={`/api/team/id-cards?ids=${person.id}`}>
            Unduh ID Card
          </a>
        ) : (
          <span>ID Card menunggu verifikasi</span>
        )}
        {files.map(
          ([label, key]) =>
            key && (
              <a
                key={label}
                role="menuitem"
                href={`/api/files/${key}`}
                target="_blank"
                rel="noreferrer"
              >
                {label}
              </a>
            ),
        )}
        {canDelete && (
          <button
            type="button"
            role="menuitem"
            className="is-danger"
            onClick={onDelete}
          >
            Hapus
          </button>
        )}
      </div>
    </>
  );
}

export function OfficialsBoard({
  people,
  open: registrationOpen,
  locked,
  initialQuery,
}: {
  people: TeamOfficial[];
  open: boolean;
  locked: boolean;
  initialQuery: string;
}) {
  const [modal, setModal] = useState<{
    kind: "edit" | "delete";
    person?: TeamOfficial;
  } | null>(null);
  const [notice, setNotice] = useState("");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());

  const ready = people.filter(cardReady);
  const cards = ready.filter((p) => picked.has(p.id));
  const close = () => setModal(null);
  const done = (message: string) => {
    setNotice(message);
    setModal(null);
  };

  const columns: TeamColumn<TeamOfficial>[] = [
    {
      label: "Nama & Kontak",
      sort: (p) => p.name,
      cell: (p) => (
        <>
          <strong>{p.name}</strong>
          <small>{p.phone || "Belum ada nomor"}</small>
        </>
      ),
    },
    {
      label: "Jabatan",
      sort: (p) => normalDuty(p.duty),
      cell: (p) => normalDuty(p.duty),
    },
    {
      label: "Lisensi / Pas Foto",
      sort: (p) => String(complete(p)),
      cell: (p) => {
        const key = p.cert_key ?? p.photo_key;
        return complete(p) ? (
          <Tag tone="ok" href={`/api/files/${key}`}>
            file available
          </Tag>
        ) : key ? (
          <Tag tone="wait" href={`/api/files/${key}`}>
            1 dari 2 file
          </Tag>
        ) : (
          <Tag tone="bad">No available file</Tag>
        );
      },
    },
    {
      label: "Status Verifikasi",
      sort: (p) => p.doc_status,
      cell: (p) => <ReviewTag status={p.doc_status} />,
    },
    {
      label: "ID Card",
      sort: (p) => String(cardReady(p)),
      cell: (p) =>
        cardReady(p) ? (
          <Tag tone="ok">Set</Tag>
        ) : (
          <Tag tone="bad">Unset</Tag>
        ),
    },
    {
      label: "Aksi",
      cell: (p) => (
        <span className="icon-actions">
          <button
            type="button"
            className="icon-button"
            aria-label={`Edit ${p.name}`}
            disabled={locked}
            onClick={() => setModal({ kind: "edit", person: p })}
          >
            <img
              alt=""
              width={24}
              height={26}
              src="/joonbi/HiHiOutlinePencilAlt.svg"
            />
          </button>
          <RowMenu
            person={p}
            canDelete={registrationOpen}
            onDelete={() => setModal({ kind: "delete", person: p })}
          />
        </span>
      ),
    },
  ];

  return (
    <div className="team-page">
      <TeamHeader
        title="Data Coach & Official"
        description="Kelola daftar pelatih, official, dan manajer kontingen serta unduh ID Card resmi."
      >
        {ready.length ? (
          <a
            className="btn-secondary"
            href={`/api/team/id-cards${cards.length ? `?ids=${cards.map((p) => p.id).join(",")}` : ""}`}
          >
            {cards.length
              ? `Unduh ID Card (${cards.length})`
              : "Unduh Semua ID Card"}
          </a>
        ) : (
          <button
            type="button"
            className="btn-secondary"
            disabled
            title="ID Card tersedia setelah berkas diverifikasi panitia"
          >
            Unduh Semua ID Card
          </button>
        )}
        <button
          type="button"
          className="primary"
          disabled={!registrationOpen}
          onClick={() => setModal({ kind: "edit" })}
        >
          + Tambah Coach / Official
        </button>
      </TeamHeader>

      {!registrationOpen && (
        <InfoBanner tone="warning">
          Pendaftaran sedang ditutup. Hubungi panitia untuk menambah coach atau
          official.
        </InfoBanner>
      )}
      {notice && (
        <InfoBanner tone="success" role="status">
          {notice}
        </InfoBanner>
      )}

      <TeamRecords
        rows={people}
        rowKey={(p) => p.id}
        columns={columns}
        filters={filters}
        initialQuery={initialQuery}
        search={(p) => [p.name, p.phone, normalDuty(p.duty)].join(" ")}
        empty="Belum ada coach atau official. Klik + Tambah Coach / Official untuk memulai."
        selection={{
          selected: picked,
          onChange: setPicked,
          keyOf: (p) => (cardReady(p) ? p.id : null),
          label: (p) => p.name,
          quiet: true,
        }}
      />

      {modal?.kind === "edit" && (
        <OfficialModal person={modal.person} onClose={close} onDone={done} />
      )}
      {modal?.kind === "delete" && modal.person && (
        <DeleteModal person={modal.person} onClose={close} onDone={done} />
      )}
    </div>
  );
}
