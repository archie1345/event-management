import { db, events, competitionClasses } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveClassAction, saveEventAction } from "@/actions/setup-actions";

const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
const input = (name: string, label: string, value = "", type = "text") => <label className="block text-xs font-semibold text-slate-600">{label}<input className={`${field} mt-1`} name={name} type={type} defaultValue={value} required /></label>;

export default async function AdminSetupPage() {
  await requireStaffSession(["SUPER_ADMIN"]);
  const [allEvents, classes] = await Promise.all([db.select().from(events), db.select().from(competitionClasses)]);
  const event = allEvents[0];
  return <div className="space-y-8"><h1 className="text-2xl font-bold">Pengaturan event, kelas, dan jadwal</h1>
    <section className="rounded-2xl border bg-white p-6"><h2 className="mb-4 text-lg font-bold">{event ? "Event aktif" : "Tambah event"}</h2>
      <form action={saveEventAction} className="grid gap-4 sm:grid-cols-2">{event && <input type="hidden" name="id" value={event.id} />}
        {input("name", "Nama event", event?.name)}{input("slug", "Slug", event?.slug)}{input("location", "Lokasi", event?.location)}{input("eventDateLabel", "Tanggal event", event?.eventDateLabel)}
        {input("bankName", "Bank", event?.bankName)}{input("bankAccountNumber", "Nomor rekening", event?.bankAccountNumber)}{input("bankAccountHolder", "Nama pemilik rekening", event?.bankAccountHolder)}{input("activeBatchName", "Batch pendaftaran", event?.activeBatchName)}
        {input("contingentFee", "Biaya registrasi kontingen (Rp)", String(event?.contingentFee ?? 250000), "number")}{input("revisionFee", "Biaya revisi (Rp)", String(event?.revisionFee ?? 75000), "number")}
        <label className="flex items-center gap-2 text-sm"><input name="registrationOpen" type="checkbox" defaultChecked={event?.registrationOpen ?? true} />Pendaftaran dibuka</label>
        <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">Simpan event</button>
      </form>
    </section>
    <section className="rounded-2xl border bg-white p-6"><h2 className="mb-4 text-lg font-bold">Kelas dan jadwal timbang ({classes.length})</h2><div className="space-y-3">{classes.map((item) => <form action={saveClassAction} key={item.id} className="grid gap-3 rounded-xl border p-4 md:grid-cols-[1fr_180px_220px_1fr_auto] md:items-end">
      <input type="hidden" name="id" value={item.id} /><div><div className="text-sm font-bold">{item.searchLabel}</div><div className="text-xs text-slate-500">{item.code}</div></div>
      <label className="text-xs font-semibold">Biaya (Rp)<input className={`${field} mt-1`} name="feeAmount" type="number" min="0" required defaultValue={item.feeAmount} /></label>
      <label className="text-xs font-semibold">Jadwal timbang<input className={`${field} mt-1`} name="weighInScheduleAt" type="datetime-local" defaultValue={item.weighInScheduleAt ? new Date(item.weighInScheduleAt.getTime()-item.weighInScheduleAt.getTimezoneOffset()*60000).toISOString().slice(0,16) : ""} /></label>
      <label className="text-xs font-semibold">Sesi / lokasi timbang<input className={`${field} mt-1`} name="weighInSessionLabel" defaultValue={item.weighInSessionLabel ?? ""} /></label>
      <div className="flex items-center gap-3"><label className="text-xs"><input name="isActive" type="checkbox" defaultChecked={item.isActive} /> Aktif</label><button className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white">Simpan</button></div>
    </form>)}</div></section>
  </div>;
}
