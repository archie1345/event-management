import { Dialog } from "@/components/ui/dialog";
import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveClassWeighScheduleAction } from "@/actions/setup-actions";
import { listing, type Params } from "../../_lib/list";

export default async function ClassWeighSchedulePage(props: Params) {
  const staff = await requireStaffSession(["ADMIN"]);
  const { event, q, like, offset, filters, pager } = await listing(props);
  const params = await props.searchParams;
  const editable = !!event && (!event.locked || staff.role === "ADMIN");
  const rows = event
    ? (
        await db.execute<{
          id: string;
          code: string;
          name: string;
          discipline: string;
          local_at: string | null;
          session: string | null;
          zone: string;
        }>(sql`
    select c.id,c.code,c.search_label name,c.discipline::text discipline,c.weigh_in_session_label session,e.zone,
      to_char(c.weigh_in_schedule_at at time zone e.zone,'YYYY-MM-DD"T"HH24:MI') as local_at
    from competition_classes c join events e on e.id=c.event_id
    where e.id=${event.id} and concat_ws(' ',c.code,c.search_label) ilike ${like}
    order by c.code limit 21 offset ${offset}
  `)
      ).rows
    : [];

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="overline">
            TIMBANG BADAN · {event?.name ?? "PENYELENGGARA"}
          </p>
          <h1 className="mt-1">Pengaturan Timbang Badan</h1>
          <p className="muted text-sm mt-1">
            Atur waktu dan meja/sesi timbang badan untuk masing-masing kelas
            pertandingan.
            {event && ` Zona waktu aktif: ${event.zone}.`}
          </p>
        </div>
        {event && (
          <Link
            className="btn-secondary"
            href={`/admin/weigh-in?event=${event.id}`}
          >
            ‹ Kembali ke Meja Timbang
          </Link>
        )}
      </div>

      {params.ok && (
        <div className="alert-ok" role="status">
          Jadwal sesi timbang kelas berhasil diperbarui.
        </div>
      )}
      {params.error && (
        <div className="alert-error" role="alert">
          Jadwal belum tersimpan. Periksa format tanggal/jam, status kunci H+1,
          dan alasan perubahan Admin.
        </div>
      )}

      {!event ? (
        <section className="panel empty-state">Belum ada event aktif.</section>
      ) : (
        <section className="panel space-y-4">
          {filters([], "", "Cari kode atau nama kelas pertandingan…")}

          {!editable && (
            <div className="alert-error" role="status">
              Event terkunci pada H+1. Hanya Admin yang dapat mengubah
              jadwal sesi kelas.
            </div>
          )}

          {!rows.length ? (
            <div className="empty-state">
              {q
                ? "Tidak ada kelas yang sesuai dengan pencarian."
                : "Belum ada kelas pertandingan pada event ini."}
            </div>
          ) : (
            <div className="table-wrap">
              <RecordTable>
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Kelas</th>
                    <th>Pengaturan Jadwal & Sesi Meja Timbang</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 20).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="font-mono font-semibold">
                          {item.code}
                        </span>
                      </td>
                      <td>
                        <strong>{item.name}</strong>
                        <div className="muted text-xs">
                          {item.discipline.replaceAll("_", " ")}
                        </div>
                      </td>
                      <td>
                        <Dialog
                          title="Pengaturan Sesi Timbang"
                          label={item.session || "+ Tambah Sesi"}
                          className="btn-secondary"
                        >
                          <form action={saveClassWeighScheduleAction}>
                            <input
                              type="hidden"
                              name="eventId"
                              value={event.id}
                            />
                            <input type="hidden" name="id" value={item.id} />
                            <input type="hidden" name="q" value={q} />
                            <input
                              type="hidden"
                              name="page"
                              value={offset / 20 + 1}
                            />
                            <fieldset
                              disabled={!editable}
                              className="flex flex-wrap items-end gap-2.5"
                            >
                              <legend className="sr-only">{item.name}</legend>
                              <label className="form-field">
                                <span>Waktu ({item.zone})</span>
                                <input
                                  type="datetime-local"
                                  name="weighInScheduleAt"
                                  defaultValue={item.local_at ?? ""}
                                />
                              </label>
                              <label className="form-field">
                                <span>Label Sesi / Meja</span>
                                <input
                                  name="weighInSessionLabel"
                                  defaultValue={item.session ?? ""}
                                  placeholder="Misal: Sesi 1 · Meja A"
                                />
                              </label>
                              {event.locked && editable && (
                                <label className="form-field">
                                  <span>Alasan Override Admin</span>
                                  <input name="reason" required />
                                </label>
                              )}
                              {editable && (
                                <div className="row-actions">
                                  <button type="submit" className="primary">
                                    Simpan
                                  </button>
                                  <button
                                    type="reset"
                                    className="btn-secondary"
                                  >
                                    Reset
                                  </button>
                                </div>
                              )}
                            </fieldset>
                          </form>
                        </Dialog>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </RecordTable>
            </div>
          )}
          {pager(rows.length)}
        </section>
      )}
    </div>
  );
}
