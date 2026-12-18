import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveClassWeighScheduleAction } from "@/actions/setup-actions";
import { listing, type Params } from "../../list";

export default async function ClassWeighSchedulePage(props: Params) {
  const staff = await requireStaffSession(["SUPER_ADMIN", "ADMIN"]);
  const { event, q, like, offset, pager } = await listing(props);
  const params = await props.searchParams;
  const editable = !!event && (!event.locked || staff.role === "SUPER_ADMIN");
  const rows = event ? (await db.execute<{
    id: string; code: string; name: string; local_at: string | null; session: string | null; zone: string;
  }>(sql`
    select c.id,c.code,c.search_label name,c.weigh_in_session_label session,e.zone,
      to_char(c.weigh_in_schedule_at at time zone e.zone,'YYYY-MM-DD"T"HH24:MI') as local_at
    from competition_classes c join events e on e.id=c.event_id
    where e.id=${event.id} and concat_ws(' ',c.code,c.search_label) ilike ${like}
    order by c.code limit 21 offset ${offset}
  `)).rows : [];

  return <div className="space-y-5">
    <div>
      <h1>Jadwal Timbang per Kelas</h1>
      <p className="muted mt-2">Atur waktu dan sesi timbang badan tanpa mengubah data kelas.{rows[0] && ` Zona waktu: ${rows[0].zone}.`}</p>
    </div>
    {params.ok && <p role="status">Jadwal timbang tersimpan.</p>}
    {params.error && <p role="alert">Jadwal belum tersimpan. Periksa waktu, status event, dan alasan perubahan.</p>}
    {!event ? <p className="panel">Belum ada event.</p> : <section className="panel space-y-4">
      <form className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="event" value={event.id} />
        <label className="grid gap-1 text-sm font-semibold">Cari kelas<input type="search" name="q" defaultValue={q} /></label>
        <button className="primary">Cari</button>
      </form>
      {!editable && <p>Event terkunci. Hanya Super Admin dapat mengubah jadwal.</p>}
      {!rows.length && <p className="muted">Belum ada kelas yang sesuai.</p>}
      {rows.slice(0, 20).map(item => (
        <form key={item.id} action={saveClassWeighScheduleAction} className="border-t pt-4">
          <input type="hidden" name="eventId" value={event.id} />
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="q" value={q} />
          <input type="hidden" name="page" value={offset / 20 + 1} />
          <fieldset disabled={!editable} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_repeat(2,minmax(0,1fr))_auto] xl:items-end">
            <legend className="sr-only">{item.name}</legend>
            <div><p className="font-semibold">{item.name}</p><p className="muted text-sm">{item.code}</p></div>
            <label className="grid gap-1 text-sm font-semibold">Waktu timbang<input type="datetime-local" name="weighInScheduleAt" defaultValue={item.local_at ?? ""} /></label>
            <label className="grid gap-1 text-sm font-semibold">Sesi / lokasi<input name="weighInSessionLabel" defaultValue={item.session ?? ""} /></label>
            {event.locked && editable && <label className="grid gap-1 text-sm font-semibold">Alasan perubahan SU<input name="reason" required /></label>}
            {editable && <button className="primary">Simpan</button>}
          </fieldset>
        </form>
      ))}
      {pager(rows.length)}
    </section>}
  </div>;
}
