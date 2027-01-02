import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { operate } from "@/actions/live";
import {
  columns,
  xlsxTemplateDataUri,
  type validate,
} from "@/lib/imports";
import { StatusBadge } from "../_lib/list";

export type WeighDraft = {
  rows: ReturnType<typeof validate>;
  file: string;
};

export function WeighImportPanel({
  eventId,
  eventSlug,
  locked,
  workspace,
  draftId,
  draft,
  previewPage,
  openByDefault = false,
  baseUrl,
}: {
  eventId: string;
  eventSlug: string;
  locked: boolean;
  workspace: "weigh-in" | "live";
  draftId?: string;
  draft?: WeighDraft;
  previewPage: number;
  openByDefault?: boolean;
  baseUrl: string;
}) {
  const keys = columns.weigh;
  const firstRow = (previewPage - 1) * 25;
  const totalPages = Math.max(1, Math.ceil((draft?.rows.length || 1) / 25));

  const errorRows = draft?.rows.filter((d) => d.errors.length > 0) ?? [];
  const dupCount =
    draft?.rows.filter((d) =>
      d.errors.some((e) => e.toLowerCase().includes("duplikat") || e.includes("Jadwal sudah ada")),
    ).length ?? 0;
  const unmatchedCount =
    draft?.rows.filter((d) =>
      d.errors.some(
        (e) =>
          e.includes("tidak ditemukan") ||
          e.includes("ambigu") ||
          e.includes("Tim "),
      ),
    ).length ?? 0;
  const weightClassCount =
    draft?.rows.filter((d) =>
      d.errors.some(
        (e) =>
          e.includes("Berat") ||
          e.includes("Kelas") ||
          e.includes("Divisi") ||
          e.includes("Gender"),
      ),
    ).length ?? 0;

  const csvHref =
    "data:text/csv;charset=utf-8," +
    encodeURIComponent(keys.join(",") + "\n");
  const xlsxHref = xlsxTemplateDataUri("weigh", eventSlug);

  const pageHref = (nextPreviewPage: number) =>
    `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}draft=${draftId}&preview=${nextPreviewPage}#import`;

  return (
    <div id="import" className="space-y-4">
      <details
        className="panel space-y-4"
        open={openByDefault || Boolean(draftId)}
      >
        <summary className="cursor-pointer font-bold text-base">
          Impor Data Timbang Badan (Excel .xlsx / CSV / TSV / DOCX)
        </summary>

        <div className="subpanel space-y-2 mt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              Unggah lembar pertama <strong>.xlsx</strong>, berkas{" "}
              <strong>.csv / .tsv</strong>, atau satu tabel{" "}
              <strong>.docx</strong> (maks. 2 MB · 1.000 baris). Hasil yang sudah tersimpan tidak pernah ditimpa diam-diam.
            </p>
            <div className="row-actions">
              <a
                className="btn-secondary"
                download={`templat-timbang-${eventSlug}.xlsx`}
                href={xlsxHref}
              >
                Unduh Templat .xlsx
              </a>
              <a
                className="btn-secondary"
                download={`templat-timbang-${eventSlug}.csv`}
                href={csvHref}
              >
                Unduh Templat .csv
              </a>
            </div>
          </div>
          <p className="muted text-xs">
            Kode event aktif: <code>{eventSlug}</code> ·{" "}
            <code>division</code> = <code>PRESTASI</code> / <code>PEMULA</code>{" "}
            · <code>gender</code> = <code>M</code> / <code>F</code>. Isi{" "}
            <code>athleteId</code> dari profil atlet untuk mencocokkan nama yang sama secara pasti.
          </p>
        </div>

        <form action={operate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-2">
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="tab" value="weigh" />
          {workspace === "weigh-in" && (
            <input type="hidden" name="workspace" value="weigh-in" />
          )}
          <input type="hidden" name="action" value="preview" />
          <input type="hidden" name="kind" value="weigh" />

          <label className="form-field sm:col-span-2">
            <span>Pilih Berkas Impor (.xlsx, .csv, .tsv, .docx)</span>
            <input
              aria-label="Berkas impor timbang badan"
              name="file"
              type="file"
              accept=".xlsx,.csv,.tsv,.docx"
              required
            />
          </label>

          <div className="form-field justify-end">
            <label className="checkbox-row">
              <input type="checkbox" name="scheduleOnly" />
              <span>Hanya jadwal sesi (tanpa hasil berat kg)</span>
            </label>
          </div>

          <details className="sm:col-span-full subpanel">
            <summary className="cursor-pointer text-sm font-semibold">
              Opsi Khusus: Impor Jadwal Lembar Prestasi BOB 2026 (.xlsx, maks. 5 MB)
            </summary>
            <div className="grid gap-3 pt-3 sm:grid-cols-4">
              <label className="checkbox-row">
                <input name="bob" type="checkbox" />
                <span>Aktifkan mode BOB 2026</span>
              </label>
              <label className="form-field">
                <span>Konfirmasi Slug Event</span>
                <input name="slug" placeholder={eventSlug} />
              </label>
              <label className="form-field">
                <span>Tanggal Timbang</span>
                <input type="date" name="day" />
              </label>
              <label className="form-field">
                <span>Jam Sesi</span>
                <input type="time" name="time" />
              </label>
            </div>
          </details>

          {locked && (
            <label className="form-field sm:col-span-full">
              <span>Event Terkunci · Alasan Override Admin (Wajib)</span>
              <input
                name="reason"
                required
                placeholder="Alasan impor data pada event terkunci…"
              />
            </label>
          )}

          <div className="row-actions sm:col-span-full">
            <button type="submit" className="primary">
              Buat Pratinjau Impor
            </button>
          </div>
        </form>
      </details>

      {draftId && !draft && (
        <div className="alert-warn" role="alert">
          Pratinjau impor telah disimpan atau kedaluwarsa (batas 1 jam). Unggah berkas kembali bila diperlukan.
        </div>
      )}

      {draft && (
        <section className="panel space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="overline">PRATINJAU SEBELUM SIMPAN</p>
              <h2 className="mt-0.5">
                Berkas: {draft.file || "Input Manual"} ({draft.rows.length} baris)
              </h2>
            </div>
            <Link className="btn-secondary" href={baseUrl}>
              Batalkan Draf Impor
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="badge badge-ok">
              Valid: {draft.rows.length - errorRows.length}
            </span>
            <span
              className={
                "badge " + (errorRows.length ? "badge-danger" : "badge-neutral")
              }
            >
              Perlu Perbaikan: {errorRows.length}
            </span>
            {dupCount > 0 && (
              <span className="badge badge-warn">
                Duplikat / Sudah Tercatat: {dupCount}
              </span>
            )}
            {unmatchedCount > 0 && (
              <span className="badge badge-warn">
                Atlet / Tim Ambigu atau Tidak Cocok: {unmatchedCount}
              </span>
            )}
            {weightClassCount > 0 && (
              <span className="badge badge-warn">
                Kelas / Berat Tidak Valid: {weightClassCount}
              </span>
            )}
          </div>

          <div className="table-wrap preview">
            <RecordTable>
              <thead>
                <tr>
                  <th>Baris</th>
                  <th>Atlet & ID</th>
                  <th>Kontingen</th>
                  <th>Kelas / Kategori</th>
                  <th>Jadwal</th>
                  <th>Berat (kg)</th>
                  <th>Status Hasil</th>
                  <th>Validasi & Koreksi Baris</th>
                </tr>
              </thead>
              <tbody>
                {draft.rows
                  .slice(firstRow, firstRow + 25)
                  .map((d, i) => {
                    const rowIndex = firstRow + i;
                    const hasOutBounds = d.errors.some((v) =>
                      v.includes("batas kelas"),
                    );
                    return (
                      <tr key={rowIndex}>
                        <td>#{d.row.line || rowIndex + 2}</td>
                        <td>
                          <strong>
                            {d.blue?.name || d.row.athlete || "—"}
                          </strong>
                          <div className="muted text-xs font-mono">
                            {d.blue?.athlete
                              ? `ID: ${d.blue.athlete.slice(0, 8)}…`
                              : d.row.athleteId
                                ? `Input ID: ${d.row.athleteId}`
                                : "Tanpa ID"}
                          </div>
                        </td>
                        <td>{d.blue?.team || d.row.team || "—"}</td>
                        <td>
                          <span className="font-mono font-semibold">
                            {d.row.class || "—"}
                          </span>
                          <div className="muted text-xs">
                            {d.row.division} · {d.row.category}
                            {d.row.gender ? ` · ${d.row.gender}` : ""}
                          </div>
                        </td>
                        <td>{d.scheduled.replace("T", " ")}</td>
                        <td>
                          <strong>{d.row.kg ? `${d.row.kg} kg` : "Jadwal"}</strong>
                        </td>
                        <td>
                          <StatusBadge
                            value={d.weighResult ?? (d.row.kg ? "PASSED" : "NOT_CHECKED")}
                          />
                        </td>
                        <td>
                          <details open={d.errors.length > 0 && errorRows.length <= 5}>
                            <summary
                              className={
                                "cursor-pointer text-sm font-semibold " +
                                (d.errors.length ? "text-red-700" : "accent")
                              }
                            >
                              {d.errors.length
                                ? `⚠ ${d.errors.join(" · ")} (Perbaiki)`
                                : "✓ Valid · Edit baris"}
                            </summary>

                            <form
                              action={operate}
                              className="subpanel mt-2 grid gap-2.5 min-w-[290px]"
                            >
                              <input type="hidden" name="eventId" value={eventId} />
                              <input type="hidden" name="tab" value="weigh" />
                              {workspace === "weigh-in" && (
                                <input
                                  type="hidden"
                                  name="workspace"
                                  value="weigh-in"
                                />
                              )}
                              <input type="hidden" name="action" value="revise" />
                              <input type="hidden" name="id" value={draftId} />
                              <input type="hidden" name="kind" value="weigh" />
                              <input
                                type="hidden"
                                name="index"
                                value={String(rowIndex)}
                              />

                              {d.candidates && d.candidates.length > 0 && (
                                <label className="form-field">
                                  <span>
                                    Pilih Atlet Terdaftar di Kelas Ini (Resolusi Manual)
                                  </span>
                                  <select name="pickCandidate" defaultValue="">
                                    <option value="">
                                      — Pilih kandidat atlet yang sesuai —
                                    </option>
                                    {d.candidates.map((c) => (
                                      <option
                                        key={c.athlete}
                                        value={`${c.athlete}|${c.team}|${c.name}`}
                                      >
                                        {c.name} · {c.team} (ID: {c.athlete.slice(0, 8)}…)
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}

                              <div className="grid gap-2 sm:grid-cols-2">
                                {keys.map((k) => (
                                  <label key={k} className="form-field">
                                    <span>{k}</span>
                                    <input
                                      name={k}
                                      defaultValue={d.row[k] ?? ""}
                                    />
                                  </label>
                                ))}
                              </div>

                              {(hasOutBounds || d.row.review === "yes") && (
                                <label className="checkbox-row alert-warn !p-2">
                                  <input
                                    type="checkbox"
                                    name="review"
                                    value="yes"
                                    defaultChecked={d.row.review === "yes"}
                                  />
                                  <span>
                                    Konfirmasi berat aktual di luar batas kelas ({d.weighResult})
                                  </span>
                                </label>
                              )}

                              {locked && (
                                <label className="form-field">
                                  <span>Alasan Override Admin</span>
                                  <input name="reason" required />
                                </label>
                              )}

                              <div className="row-actions">
                                <button type="submit" className="primary">
                                  Validasi Ulang Baris
                                </button>
                                <button type="reset" className="btn-secondary">
                                  Reset
                                </button>
                                {draft.rows.length > 1 && (
                                  <button
                                    type="submit"
                                    className="btn-danger"
                                    name="omit"
                                    value="yes"
                                  >
                                    Hapus dari Draf
                                  </button>
                                )}
                              </div>
                            </form>
                          </details>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </RecordTable>
          </div>

          {draft.rows.length > 25 && (
            <nav className="pager-bar" aria-label="Halaman pratinjau impor">
              <span>
                Halaman pratinjau {previewPage} dari {totalPages}
              </span>
              <div className="pager-controls">
                {previewPage > 1 && (
                  <Link
                    className="btn-secondary"
                    href={pageHref(previewPage - 1)}
                  >
                    ‹ Sebelumnya
                  </Link>
                )}
                {firstRow + 25 < draft.rows.length && (
                  <Link
                    className="btn-secondary"
                    href={pageHref(previewPage + 1)}
                  >
                    Berikutnya ›
                  </Link>
                )}
              </div>
            </nav>
          )}

          {errorRows.length > 0 ? (
            <div className="alert-error" role="alert">
              Masih terdapat <strong>{errorRows.length} baris</strong> yang perlu dikoreksi atau dikeluarkan sebelum seluruh pratinjau dapat disimpan ke basis data.
            </div>
          ) : (
            <form
              className="subpanel flex flex-wrap items-center justify-between gap-4"
              action={operate}
            >
              <input type="hidden" name="eventId" value={eventId} />
              <input type="hidden" name="tab" value="weigh" />
              {workspace === "weigh-in" && (
                <input type="hidden" name="workspace" value="weigh-in" />
              )}
              <input type="hidden" name="action" value="confirm" />
              <input type="hidden" name="id" value={draftId} />
              <input type="hidden" name="kind" value="weigh" />

              <div className="flex flex-wrap items-center gap-4">
                <label className="checkbox-row">
                  <input required type="checkbox" name="confirm" value="yes" />
                  <span>
                    Saya mengonfirmasi penyimpanan{" "}
                    <strong>{draft.rows.length} baris</strong> data timbang badan ini
                  </span>
                </label>
                {locked && (
                  <input
                    name="reason"
                    required
                    aria-label="Alasan override Admin"
                    placeholder="Alasan override Admin (wajib)…"
                  />
                )}
              </div>

              <button type="submit" className="primary">
                Simpan {draft.rows.length} Baris ke Meja Timbang
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
