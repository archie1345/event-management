import { VenueRegion } from "./venue-region";
import { ClassPicker } from "./class-picker";
import { saveEventClasses } from "./classes";
import { DescriptionEditor, DocumentInput } from "./editor";
import { saveMaterials } from "./materials";
import { EventGallery } from "../_components/event-gallery";
import type { Params } from "../_lib/list";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { competitionClasses, db, events, masterClasses } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveEventAction } from "@/actions/setup-actions";
import { StatusBadge } from "../_lib/list";

const input = (
  name: string,
  label: string,
  value = "",
  type = "text",
  hint?: string,
) => (
  <label className="form-field">
    <span>{label}</span>
    <input name={name} type={type} defaultValue={value} required />
    {hint && <small className="muted text-xs font-normal">{hint}</small>}
  </label>
);

export default async function AdminSetupPage({
  searchParams,
}: {
  searchParams: Params["searchParams"];
}) {
  const staff = await requireStaffSession(["ADMIN"]);
  const params = await searchParams;
  if (params.view === "list")
    return (
      <EventGallery
        title="Pengaturan Event"
        path="/admin/setup"
        params={params}
      />
    );
  const selected = params.event;
  const allEvents = await db
    .select({
      event: events,
      locked: sql<boolean>`tournament.is_locked(events)`,
      deadline: sql<
        string | null
      >`to_char(tournament.deadline(events) at time zone events.zone,'DD Mon YYYY · HH24:MI')`,
      unlockedUntil: sql<
        string | null
      >`to_char(events.unlocked_until at time zone events.zone,'DD Mon YYYY · HH24:MI')`,
    })
    .from(events)
    .orderBy(sql`created_at desc,id`);

  const isNew = selected === "new";
  const current = isNew
    ? undefined
    : selected
      ? allEvents.find((x) => x.event.id === selected)
      : allEvents[0];
  const event = current?.event;
  const canEdit = !current?.locked || staff.role === "ADMIN";

  const base = "/admin/setup?event=" + event?.id;
  const step =
    event && (params.view === "documents" || params.view === "description" || params.view === "classes")
      ? params.view
      : null;
  const documents = step === "documents";
  const stepItems = [
    ["Data Kejuaraan", base],
    ["Dokumen Kejuaraan", base + "&view=documents"],
    ["Deskripsi Kegiatan", base + "&view=description"],
    ["Kelas Pertandingan", base + "&view=classes"],
  ] as const;
  const activeStepIdx = step === "classes" ? 3 : step ? (documents ? 1 : 2) : 0;
  const steps = (
    <nav
      aria-label="Pengaturan kejuaraan"
      className="rounded-[12px] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
    >
      {/* Mobile compact stepper — Figma Steps / Responsive (169:722) */}
      <div className="flex flex-col gap-2 sm:hidden">
        <div className="flex items-center gap-2 w-full">
          {stepItems.map(([label, href], i) => {
            const doneOrActive = i <= activeStepIdx;
            return (
              <div
                key={label}
                className={i < stepItems.length - 1 ? "flex items-center gap-2 flex-1" : "flex items-center"}
              >
                <Link
                  href={event ? href : "#identitas"}
                  aria-current={i === activeStepIdx ? "step" : undefined}
                  aria-label={label}
                  className={
                    "grid size-[26px] shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums " +
                    (doneOrActive
                      ? "bg-[#20324a] text-white"
                      : "bg-[var(--color-canvas)] text-slate-500")
                  }
                >
                  {i + 1}
                </Link>
                {i < stepItems.length - 1 && (
                  <span
                    className={
                      "h-[2px] flex-1 " +
                      (i < activeStepIdx ? "bg-[#20324a]" : "bg-[var(--color-border)]")
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
        <p className="text-xs font-semibold text-[#20324a]">
          Langkah {activeStepIdx + 1} dari {stepItems.length} ·{" "}
          {stepItems[activeStepIdx][0]}
        </p>
      </div>

      {/* Tablet & Desktop stepper — Figma Steps / Responsive (169:736) */}
      <div className="hidden sm:flex items-center justify-between gap-3">
        {stepItems.map(([label, href], i) => {
          const active = i === activeStepIdx;
          const doneOrActive = i <= activeStepIdx;
          return (
            <Link
              key={label}
              href={event ? href : "#identitas"}
              aria-current={active ? "step" : undefined}
              className="inline-flex items-center gap-2 text-xs whitespace-nowrap"
            >
              <b
                className={
                  "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums " +
                  (doneOrActive
                    ? "bg-[#20324a] text-white"
                    : "bg-[var(--color-canvas)] text-slate-500")
                }
              >
                {i + 1}
              </b>
              <span
                className={
                  active
                    ? "font-semibold text-[#20324a]"
                    : doneOrActive
                      ? "font-medium text-[#20324a]"
                      : "text-slate-500"
                }
              >
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
  if (step === "classes" && event) {
    const [existing, catalog] = await Promise.all([
      db.select({
        id: competitionClasses.id,
        name: competitionClasses.searchLabel,
        code: competitionClasses.code,
        fee: competitionClasses.feeAmount,
        selected: competitionClasses.isActive,
        assigned: sql<boolean>`competition_classes.is_active and exists(select 1 from competition_entries where competition_class_id=competition_classes.id)`,
      }).from(competitionClasses).where(eq(competitionClasses.eventId, event.id)),
      db.select().from(masterClasses).where(eq(masterClasses.isActive, true)),
    ]);
    const codes = new Set(existing.map((row) => row.code));
    const rows = [...existing, ...catalog.filter((row) => !codes.has(row.code)).map((row) => ({
      id: row.id, name: row.name, code: row.code, fee: event.enableConditionalClassFee ? row.defaultFee : event.defaultClassFee, selected: false, assigned: false,
    }))].sort((a, b) => a.code.localeCompare(b.code));
    return <section className="space-y-5">
      <h1>Kelas Pertandingan</h1>
      {steps}
      <p className="muted">Status kejuaraan · {event.status}</p>
      {params.saved === "1" && <p className="alert-ok" role="status">Pilihan kelas disimpan.</p>}
      {params.error && <p className="alert-error" role="alert">{params.error}</p>}
      <ClassPicker key={event.id} rows={rows} eventId={event.id} locked={current.locked} editablePrices={event.enableConditionalClassFee} action={saveEventClasses} />
    </section>;
  }
  if (step && event)
    return (
      <div className="space-y-6">
        <div>
          <h1>{documents ? "Dokumen Kejuaraan" : "Deskripsi Kegiatan"}</h1>
          <p className="muted mt-1 text-sm">
            {documents
              ? "Unggah proposal PDF, poster dan logo JPG, PNG atau WebP. Maksimal 3 MB per berkas."
              : "Tulis dan format deskripsi kegiatan untuk peserta."}
          </p>
        </div>
        {steps}
        {params.saved === "1" && <p role="status">Draf disimpan.</p>}
        {!canEdit && <p role="alert">Event terkunci.</p>}
        <form action={saveMaterials.bind(null, false)} key={step + event.id}>
          <input type="hidden" name="id" value={event.id} />
          <input type="hidden" name="step" value={step} />
          <fieldset
            disabled={!canEdit}
            className="grid min-w-0 gap-5 text-sm sm:p-5"
          >
            {documents ? (
              <>
                <DocumentInput
                  name="proposalKey"
                  label="Proposal Kejuaraan"
                  fileKey={event.proposalKey}
                />
                <DocumentInput
                  name="posterKey"
                  label="Poster Kejuaraan"
                  fileKey={event.posterKey}
                />
                <DocumentInput
                  name="logoKey"
                  label="Logo Kejuaraan"
                  fileKey={event.logoKey}
                />
              </>
            ) : (
              <DescriptionEditor value={event.description ?? ""} />
            )}
            {current.locked && canEdit && (
              <label className="form-field">
                Alasan Override Admin
                <input name="reason" required />
              </label>
            )}
            {/* Form Footer / Responsive — Figma 169:770 */}
            <div className="flex flex-col gap-2.5 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <button className="primary w-full sm:order-3 sm:w-auto">
                Selanjutnya →
              </button>
              <div className="grid grid-cols-2 gap-2.5 sm:contents">
                <Link
                  className="btn-secondary w-full sm:order-1 sm:mr-auto sm:w-auto"
                  href={documents ? base : base + "&view=documents"}
                >
                  ← Sebelumnya
                </Link>
                <button
                  className="btn-secondary w-full sm:order-2 sm:w-auto"
                  formAction={saveMaterials.bind(null, true)}
                  formNoValidate
                >
                  Simpan Draf
                </button>
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    );
  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="overline">
            DATA EVENT · {event ? event.name : "EVENT BARU"}
          </p>
          <h1 className="mt-1">Data Kejuaraan</h1>
          <p className="muted text-sm mt-1">
            Atur identitas turnamen, batas penguncian otomatis H+1, kebijakan
            mutasi tim, dan rekening pembayaran.
          </p>
        </div>
        <div className="row-actions">
          {event && (
            <>
              <Link
                className="btn-secondary"
                href={`/admin/classes?view=event&event=${event.id}`}
              >
                Kelas Pertandingan
              </Link>
              <Link className="primary" href="/admin/setup?event=new">
                + Tambah Event Baru
              </Link>
            </>
          )}
        </div>
      </div>

      {current?.locked && staff.role !== "ADMIN" && (
        <div className="alert-error" role="alert">
          Event ini telah melewati batas kunci otomatis H+1 ({current.deadline}{" "}
          {event?.zone}). Hanya Admin dengan alasan audit yang dapat
          mengubah pengaturan event.
        </div>
      )}

      {steps}
      {params.error && <p role="alert" className="alert-error">{params.error}</p>}
      <section className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200/80">
          <div>
            <h2>{event ? event.name : "Formulir Event Baru"}</h2>
            {current?.deadline && (
              <p className="muted text-sm mt-0.5">
                Jadwal kunci hasil H+1: <strong>{current.deadline}</strong> (
                {event?.zone})
                {current.unlockedUntil && !current.locked
                  ? ` · Dibuka sementara oleh Admin s/d ${current.unlockedUntil}`
                  : ""}
              </p>
            )}
          </div>
          {event && (
            <StatusBadge value={current?.locked ? "LOCKED" : "AKTIF"} />
          )}
        </div>

        <fieldset disabled={!canEdit}>
          <form
            key={event?.id ?? "new"}
            action={saveEventAction}
            className="space-y-6"
          >
            {event && <input type="hidden" name="id" value={event.id} />}

            <div id="identitas" className="space-y-3 scroll-mt-20">
              <p className="overline">1. IDENTITAS & PENDAFTARAN</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {input("name", "Nama Event", event?.name)}
                {input(
                  "slug",
                  "Kode / Slug Event",
                  event?.slug,
                  "text",
                  "Digunakan sebagai kolom 'event' pada berkas impor Excel/CSV.",
                )}
                {input("location", "Nama Venue", event?.location)}
                <VenueRegion required={!event} initial={{
                  provinceCode: event?.provinceCode ?? "",
                  cityCode: event?.cityCode ?? "",
                  districtCode: event?.districtCode ?? "",
                }} />
                {input(
                  "eventDateLabel",
                  "Label Tanggal Pelaksanaan",
                  event?.eventDateLabel,
                  "text",
                  "Teks tampilan publik, misal: 13 - 15 Februari 2027.",
                )}
                {input(
                  "activeBatchName",
                  "Nama Batch Pendaftaran Aktif",
                  event?.activeBatchName ?? "Batch 1",
                )}
                {input("startDate", "Tanggal Mulai Kejuaraan", event?.startDate ?? event?.finalDay ?? "", "date")}
                {input("registrationStartDate", "Tanggal Mulai Pendaftaran", event?.registrationStartDate ?? "", "date")}
                {input("registrationEndDate", "Tanggal Akhir Pendaftaran", event?.registrationEndDate ?? "", "date")}
              </div>
            </div>

            <div
              id="jadwal"
              className="space-y-3 pt-4 border-t border-slate-200/80 scroll-mt-20"
            >
              <p className="overline">
                2. PENGUNCIAN HASIL OTOMATIS (H+1) & KEBIJAKAN MUTASI
              </p>
              <div className="grid gap-4 sm:grid-cols-3">
                {input(
                  "finalDay",
                  "Hari Pertandingan Terakhir",
                  event?.finalDay ?? "",
                  "date",
                  "Hasil dikunci otomatis pada H+1 setelah tanggal ini.",
                )}
                {input(
                  "zone",
                  "Zona Waktu IANA",
                  event?.zone ?? "Asia/Jakarta",
                  "text",
                  "Contoh: Asia/Jakarta, Asia/Makassar, Asia/Jayapura.",
                )}
                {input(
                  "cutoff",
                  "Jam Cutoff Kunci H+1",
                  event?.cutoff ?? "00:00",
                  "time",
                  "Bawaan 00:00 waktu lokal pada hari H+1.",
                )}
              </div>

            </div>

            <div
              id="pembayaran"
              className="space-y-3 pt-4 border-t border-slate-200/80 scroll-mt-20"
            >
              <p className="overline">3. REKENING PEMBAYARAN & BIAYA</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {input("bankName", "Nama Bank", event?.bankName)}
                {input(
                  "bankAccountNumber",
                  "Nomor Rekening",
                  event?.bankAccountNumber,
                )}
                {input(
                  "bankAccountHolder",
                  "Atas Nama Rekening",
                  event?.bankAccountHolder,
                )}
                {input(
                  "contingentFee",
                  "Biaya Registrasi Kontingen (Rp)",
                  String(event?.contingentFee ?? 250000),
                  "number",
                )}
                {input(
                  "revisionFee",
                  "Biaya Tiket Revisi Kelas (Rp)",
                  String(event?.revisionFee ?? 75000),
                  "number",
                )}
              </div>
            </div>

            <details className="subpanel">
              <summary className="cursor-pointer font-semibold">Aturan Lanjutan</summary>
              <label className="checkbox-row">
                <input type="checkbox" name="allowExceptions" defaultChecked={event?.allowExceptions} />
                <span>Izinkan pengecualian mutasi oleh Admin setelah pendaftaran ditutup atau pertandingan dimulai. Wajib menyertakan alasan.</span>
              </label>
              <label className="checkbox-row">
                <input type="checkbox" name="enableConditionalClassFee" defaultChecked={event?.enableConditionalClassFee} />
                <span>Atur harga pendaftaran per kelas di langkah Kelas Pertandingan.</span>
              </label>
            </details>

            {current?.locked && staff.role === "ADMIN" && (
              <div className="alert-warn space-y-2">
                <label className="form-field">
                  <span>Event Terkunci · Alasan Override Admin (Wajib)</span>
                  <input
                    name="reason"
                    required
                    placeholder="Jelaskan alasan perubahan konfigurasi setelah penguncian H+1…"
                  />
                </label>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
              <label className="checkbox-row">
                <input type="checkbox" required name="confirm" />
                <span>
                  Saya telah memeriksa tanggal hari terakhir, zona waktu, dan
                  aturan penguncian H+1
                </span>
              </label>

              <div className="row-actions">
                <button type="reset" className="btn-secondary">
                  Batal
                </button>
                <button type="submit" className="primary">
                  Simpan & Lanjutkan →
                </button>
              </div>
            </div>
          </form>
        </fieldset>
      </section>
    </div>
  );
}
