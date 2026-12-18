import { listing, type Params } from "../list";
import Link from "next/link";
import { sql } from "drizzle-orm";
import {
  disciplineEnum,
  levelEnum,
  ageCategoryEnum,
  classGenderEnum,
  teamTypeEnum,
  pricingUnitEnum,
  db,
  events,
  competitionClasses,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveClassAction, saveEventAction } from "@/actions/setup-actions";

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
  const selected = (await searchParams).event;
  const { filters, pager, like, status, offset } = await listing({
    searchParams,
  });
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
  const classes = event
    ? await db
        .select({
          item: competitionClasses,
          local: sql<string>`to_char(weigh_in_schedule_at at time zone ${event.zone},'YYYY-MM-DD"T"HH24:MI')`,
        })
        .from(competitionClasses)
        .where(
          sql`event_id=${event.id} and concat_ws(' ',code,search_label) ilike ${like} and (${!status} or is_active=${status === "AKTIF"})`,
        )
        .limit(21)
        .offset(offset)
        .orderBy(competitionClasses.code)
    : [];
  const reason = current?.locked ? (
    <label>
      Event terkunci · Alasan perubahan SU
      <input className={field} name="reason" required />
    </label>
  ) : null;
  const select = (name: string, label: string, values: string[]) => (
    <label>
      {label}
      <select name={name} className={field}>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">
        Pengaturan event, kelas, dan jadwal
      </h1>
      <nav className="flex gap-4 flex-wrap text-blue-700">
        {allEvents.map(({ event: e }) => (
          <Link key={e.id} href={"?event=" + e.id}>
            {e.name}
          </Link>
        ))}
        <Link href="?event=new">+ Tambah event</Link>
      </nav>
      {current?.locked && staff.role !== "SUPER_ADMIN" && (
        <p>Event terkunci. Hanya Super Admin dapat melakukan perubahan.</p>
      )}
      <fieldset className="space-y-8 disabled:opacity-70">
        <section className="rounded-2xl border bg-white p-6">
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
        {event && (!current?.locked || staff.role === "SUPER_ADMIN") && (
          <details className="rounded-2xl border bg-white p-6">
            <summary className="cursor-pointer font-bold">
              + Tambah kelas
            </summary>
            <form
              action={saveClassAction}
              className="mt-4 grid gap-4 sm:grid-cols-3 text-sm"
            >
              <input type="hidden" name="eventId" value={event.id} />
              {input("code", "Kode unik")}
              {input("searchLabel", "Nama kelas")}
              {input("feeAmount", "Biaya", "0", "number")}
              {select("discipline", "Disiplin", disciplineEnum.enumValues)}
              {select("level", "Divisi", levelEnum.enumValues)}
              {select("ageCategory", "Kategori", ageCategoryEnum.enumValues)}
              {select("gender", "Gender", classGenderEnum.enumValues)}
              {select("teamType", "Jenis", teamTypeEnum.enumValues)}
              {select("pricingUnit", "Tarif", pricingUnitEnum.enumValues)}
              {input("count", "Jumlah atlet", "1", "number")}
              {Object.entries({
                minWeightKg: "Berat minimum (kg)",
                maxWeightKg: "Berat maksimum (kg)",
              }).map(([k, v]) => (
                <label key={k}>
                  {v}
                  <input type="number" min="1" className={field} name={k} />
                </label>
              ))}
              {(!current?.locked || staff.role === "SUPER_ADMIN") && reason}
              <button className="bg-blue-700 text-white rounded-lg p-2">
                Tambah kelas
              </button>
              <button type="reset">Batal</button>
            </form>
          </details>
        )}
        <section className="rounded-2xl border bg-white p-6">
          <h2 className="mb-4 text-lg font-bold">Kelas dan jadwal timbang</h2>
          <div className="space-y-3">
            {filters(["AKTIF", "NONAKTIF"])}
            {!classes.length && <p>Belum ada kelas yang sesuai.</p>}
            {classes.slice(0, 20).map(({ item, local }) => (
              <fieldset
                key={item.id}
                disabled={!!current?.locked && staff.role !== "SUPER_ADMIN"}
              >
                <form
                  action={saveClassAction}
                  className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 xl:grid-cols-[1fr_140px_220px_1fr_auto] md:items-end"
                >
                  <input type="hidden" name="id" value={item.id} />
                  {(!current?.locked || staff.role === "SUPER_ADMIN") && reason}
                  <div>
                    <div className="text-sm font-bold">{item.searchLabel}</div>
                    <div className="text-xs text-slate-500">{item.code}</div>
                  </div>
                  <label className="text-xs font-semibold">
                    Biaya (Rp)
                    <input
                      className={`${field} mt-1`}
                      name="feeAmount"
                      type="number"
                      min="0"
                      required
                      defaultValue={item.feeAmount}
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Jadwal timbang
                    <input
                      className={`${field} mt-1`}
                      name="weighInScheduleAt"
                      type="datetime-local"
                      defaultValue={local ?? ""}
                    />
                  </label>
                  <label className="text-xs font-semibold">
                    Sesi / lokasi timbang
                    <input
                      className={`${field} mt-1`}
                      name="weighInSessionLabel"
                      defaultValue={item.weighInSessionLabel ?? ""}
                    />
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="text-xs">
                      <input
                        name="isActive"
                        type="checkbox"
                        defaultChecked={item.isActive}
                      />{" "}
                      Aktif
                    </label>
                    <button className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white">
                      Simpan
                    </button>
                  </div>
                  <button type="reset">Batal</button>
                </form>
              </fieldset>
            ))}
          </div>
        </section>
      </fieldset>
      {event && pager(classes.length)}
    </div>
  );
}
