import type { Params } from "../list";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { db, events } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveEventAction } from "@/actions/setup-actions";

const field = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
const input = (name: string, label: string, value = "", type = "text") => (
  <label className="block text-xs font-semibold text-slate-600">
    {label}
    <input
      className={`${field} mt-1`}
      name={name}
      type={type}
      defaultValue={value}
      required
    />
  </label>
);

export default async function AdminSetupPage({
  searchParams,
}: {
  searchParams: Params["searchParams"];
}) {
  const staff = await requireStaffSession(["SUPER_ADMIN", "ADMIN"]);
  const params = await searchParams;
  if (params.view === "classes") {
    const query = new URLSearchParams(params);
    query.delete("view");
    redirect(`/admin/classes?${query}`);
  }
  const selected = params.event;
  const allEvents = await db
    .select({
      event: events,
      locked: sql<boolean>`now()>=tournament.deadline(events)`,
    })
    .from(events)
    .orderBy(sql`created_at desc,id`);
  const current = selected
    ? allEvents.find((x) => x.event.id === selected)
    : allEvents[0];
  const event = current?.event;
  const reason = current?.locked ? (
    <label>
      Event terkunci · Alasan perubahan SU
      <input className={field} name="reason" required />
    </label>
  ) : null;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1>Pengaturan Event</h1>
          <p className="muted mt-2">
            Kelola informasi, pendaftaran, dan pembayaran event.
          </p>
        </div>
        {event && (
          <Link className="primary min-h-11" href="?event=new">Tambah event</Link>
        )}
      </div>
      {current?.locked && staff.role !== "SUPER_ADMIN" && (
        <p>Event terkunci. Hanya Super Admin dapat melakukan perubahan.</p>
      )}
      <div className="space-y-6">
        <section className="panel">
          <h2 className="mb-4 text-lg font-bold">
            {event ? event.name : "Tambah event"}
          </h2>
          <fieldset
            disabled={!!current?.locked && staff.role !== "SUPER_ADMIN"}
          >
            <form
              key={event?.id ?? "new"}
              action={saveEventAction}
              className="grid gap-4 sm:grid-cols-2"
            >
              {event && <input type="hidden" name="id" value={event.id} />}
              {input("name", "Nama event", event?.name)}
              {input("slug", "Slug", event?.slug)}
              {input("location", "Lokasi", event?.location)}
              {input("eventDateLabel", "Tanggal event", event?.eventDateLabel)}
              {input(
                "finalDay",
                "Hari pertandingan terakhir",
                event?.finalDay ?? "",
                "date",
              )}
              {input("zone", "Zona waktu IANA", event?.zone ?? "Asia/Jakarta")}
              {input(
                "cutoff",
                "Kunci otomatis H+1",
                event?.cutoff ?? "00:00",
                "time",
              )}
              <label>
                <input
                  type="checkbox"
                  name="allowExceptions"
                  defaultChecked={event?.allowExceptions}
                />{" "}
                Izinkan SU menyetujui pengecualian setelah pendaftaran ditutup
                atau pertandingan dimulai
              </label>
              <label>
                Persetujuan mutasi
                <select
                  className={field}
                  name="transferPolicy"
                  defaultValue={event?.suTransferOnly ? "su" : "teams"}
                >
                  <option value="teams">
                    Kedua tim · SU menangani sengketa
                  </option>
                  <option value="su">Hanya Super Admin</option>
                </select>
              </label>
              {(!current?.locked || staff.role === "SUPER_ADMIN") && reason}
              {input("bankName", "Bank", event?.bankName)}
              {input(
                "bankAccountNumber",
                "Nomor rekening",
                event?.bankAccountNumber,
              )}
              {input(
                "bankAccountHolder",
                "Nama pemilik rekening",
                event?.bankAccountHolder,
              )}
              {input(
                "activeBatchName",
                "Batch pendaftaran",
                event?.activeBatchName,
              )}
              {input(
                "contingentFee",
                "Biaya registrasi kontingen (Rp)",
                String(event?.contingentFee ?? 250000),
                "number",
              )}
              {input(
                "revisionFee",
                "Biaya revisi (Rp)",
                String(event?.revisionFee ?? 75000),
                "number",
              )}
              <label className="flex items-center gap-2 text-sm">
                <input
                  name="registrationOpen"
                  type="checkbox"
                  defaultChecked={event?.registrationOpen ?? true}
                />
                Pendaftaran dibuka
              </label>
              <label>
                <input type="checkbox" required name="confirm" /> Konfirmasi
                tanggal dan penguncian H+1
              </label>
              <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">
                Simpan event
              </button>
              <button type="reset">Batal</button>
            </form>
          </fieldset>
        </section>
      </div>
    </div>
  );
}
