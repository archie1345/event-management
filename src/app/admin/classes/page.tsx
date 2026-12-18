import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import {
  ageCategoryEnum, classGenderEnum, competitionClasses, db,
  disciplineEnum, levelEnum, pricingUnitEnum, teamTypeEnum,
} from "@/db";
import { saveClassAction } from "@/actions/setup-actions";
import { requireStaffSession } from "@/lib/auth";
import { formatRupiah } from "@/lib/taekwondo";
import { listing, type Params } from "../list";

const ages = [
  ["PRA_CADET", "Pracadet"], ["JUNIOR", "Junior"], ["SENIOR", "Senior"],
  ["CADET", "Cadet"], ["UNDER_17", "Under 17"], ["OVER_17", "Over 17"], ["OPEN", "Open"],
] as const;
const levels = [["PEMULA", "Pemula"], ["PRESTASI", "Prestasi"]] as const;
const designText = "font-['Inter:Regular',sans-serif] text-[20px] font-normal leading-normal";
const tabBase = `${designText} inline-flex min-h-11 items-center justify-center px-3 text-[#232323] hover:bg-white`;
const field = "mt-1 block min-h-11 w-full";

function Input({ name, label, type = "text", value, optional }: {
  name: string; label: string; type?: string; value?: string | number; optional?: boolean;
}) {
  return (
    <label className="text-sm font-semibold">
      {label}
      <input className={field} name={name} type={type} min={type === "number" ? (name === "feeAmount" ? 0 : 1) : undefined} defaultValue={value} required={!optional} />
    </label>
  );
}

export default async function ClassesPage(props: Params) {
  const staff = await requireStaffSession(["SUPER_ADMIN", "ADMIN"]);
  const params = await props.searchParams;
  const { event, q, like, status, offset } = await listing(props);
  const age = ages.find(([key]) => key === params.age) ?? ages[0];
  const level = levels.find(([key]) => key === params.level) ?? levels[0];
  const ageKey: (typeof ageCategoryEnum.enumValues)[number] = age[0];
  const levelKey: (typeof levelEnum.enumValues)[number] = level[0];
  const url = (overrides: Record<string, string>) => "/admin/classes?" + new URLSearchParams({
    event: event?.id ?? "", age: ageKey, level: levelKey, q, status, ...overrides,
  });
  const canEdit = !!event && (!event.locked || staff.role === "SUPER_ADMIN");
  const rows = event ? await db.select().from(competitionClasses).where(and(
    eq(competitionClasses.eventId, event.id),
    eq(competitionClasses.ageCategory, ageKey),
    eq(competitionClasses.level, levelKey),
    sql`concat_ws(' ', code, search_label) ilike ${like}`,
    status === "AKTIF" || status === "NONAKTIF" ? eq(competitionClasses.isActive, status === "AKTIF") : undefined,
  )).orderBy(competitionClasses.code).limit(21).offset(offset) : [];

  return (
    <section className="min-h-[38rem] bg-[#fff] px-4 py-7 text-[#171717] sm:px-8 sm:py-10 lg:px-12" aria-labelledby="classes-heading">
      <div className="mx-auto max-w-[978px]">
        <h1 id="classes-heading" className={`${designText} !text-[20px] !font-normal !tracking-normal`}>Kelas</h1>
        {!event ? <p className="mt-6 text-sm">Belum ada event. <Link className="underline" href="/admin/setup?event=new">Tambah event</Link></p> : (
          <>
            <nav aria-label="Kategori usia" className="mt-5 flex flex-wrap items-start gap-2 sm:gap-4">
              {ages.slice(0, 3).map(([key, label]) => (
                <Link key={key} className={`${tabBase} min-w-[108px] ${ageKey === key ? "!bg-[#454545] !text-white" : "bg-[#d9d9d9]"}`} href={url({ age: key })} aria-current={ageKey === key ? "page" : undefined}>
                  {label}
                </Link>
              ))}
              <details className="relative" key={ageKey}>
                <summary className={`flex min-h-11 cursor-pointer items-center gap-2 bg-[#ededed] px-3 text-sm ${ages.slice(3).some(([key]) => key === ageKey) ? "font-bold" : ""}`}>
                  {ages.slice(3).some(([key]) => key === ageKey) ? age[1] : "Kategori lain"}
                  <span aria-hidden="true">▾</span>
                </summary>
                <div className="absolute left-0 z-10 mt-1 grid min-w-32 border border-[#c0c0c0] bg-[#fff] shadow-sm">
                  {ages.slice(3).map(([key, label]) => (
                    <Link key={key} href={url({ age: key })} aria-current={ageKey === key ? "page" : undefined} className="flex min-h-11 items-center px-3 text-sm hover:bg-[#e7e7e7] aria-[current=page]:font-bold">{label}</Link>
                  ))}
                </div>
              </details>
            </nav>
            <div className="mt-4 min-h-[409px] max-w-[794px] bg-[#d9d9d9] p-3 sm:p-4">
              <nav className="flex flex-wrap gap-3 sm:gap-6" aria-label="Divisi kelas">
                {levels.map(([key, label]) => (
                  <Link key={key} className={`${tabBase} min-w-[126px] ${levelKey === key ? "!bg-[#454545] !text-white" : "bg-[#b2afaf]"}`} href={url({ level: key })} aria-current={levelKey === key ? "page" : undefined}>{label}</Link>
                ))}
              </nav>
              <div className="mt-5 space-y-3">
                <form className="flex flex-wrap items-end gap-2" action="/admin/classes">
                  <input type="hidden" name="event" value={event.id} />
                  <input type="hidden" name="age" value={ageKey} />
                  <input type="hidden" name="level" value={levelKey} />
                  <label className="w-full text-sm font-semibold sm:w-auto sm:flex-1">
                    Cari kelas
                    <input key={q} className={field} name="q" type="search" placeholder="Nama atau kode" defaultValue={q} />
                  </label>
                  <label className="text-sm font-semibold">
                    Status
                    <select key={status} className={field} name="status" defaultValue={status}>
                      <option value="">Semua</option><option value="AKTIF">Aktif</option><option value="NONAKTIF">Nonaktif</option>
                    </select>
                  </label>
                  <button className="primary">Terapkan</button>
                  {(q || status) && <Link className="inline-flex min-h-11 items-center px-2 text-sm underline" href={url({ q: "", status: "" })}>Hapus filter</Link>}
                </form>
                {!canEdit && <p className="text-sm">Event terkunci. Hanya Super Admin dapat mengubah kelas.</p>}
                {canEdit && (
                  <details key={`${event.id}:${ageKey}:${levelKey}`} className="border border-[#adadad] bg-[#fff]">
                    <summary className="min-h-11 cursor-pointer px-3 py-3 text-sm font-semibold">Tambah kelas</summary>
                    <form action={saveClassAction} className="grid gap-3 p-3 sm:grid-cols-2">
                      <input type="hidden" name="eventId" value={event.id} />
                      <input type="hidden" name="ageCategory" value={ageKey} />
                      <input type="hidden" name="level" value={levelKey} />
                      <Input name="code" label="Kode unik" />
                      <Input name="searchLabel" label="Nama kelas" />
                      <Input name="feeAmount" label="Biaya (Rp)" type="number" value={0} />
                      {([
                        ["discipline", "Disiplin", disciplineEnum.enumValues],
                        ["gender", "Gender", classGenderEnum.enumValues],
                        ["teamType", "Jenis", teamTypeEnum.enumValues],
                        ["pricingUnit", "Tarif", pricingUnitEnum.enumValues],
                      ] as const).map(([name, label, values]) => (
                        <label className="text-sm font-semibold" key={name}>
                          {label}<select className={field} name={name}>{values.map(value => <option key={value}>{value}</option>)}</select>
                        </label>
                      ))}
                      <Input name="count" label="Jumlah atlet" type="number" value={1} />
                      <Input name="minWeightKg" label="Berat minimum (kg)" type="number" optional />
                      <Input name="maxWeightKg" label="Berat maksimum (kg)" type="number" optional />
                      {event.locked && <Input name="reason" label="Alasan perubahan SU" />}
                      <button className="primary">Simpan kelas</button>
                    </form>
                  </details>
                )}
                <ul className="divide-y divide-[#c0c0c0] border border-[#adadad] bg-[#fff]">
                  {!rows.length && <li className="p-5 text-sm">Belum ada kelas {age[1]} · {level[1]} yang sesuai.</li>}
                  {rows.slice(0, 20).map((item) => (
                    <li key={item.id} className="p-3 sm:px-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold">{item.searchLabel}</p>
                          <p className="text-sm text-[#494949]">{item.code} · {item.discipline.replaceAll("_", " ")}{item.weightLabel && ` · ${item.weightLabel}`}</p>
                        </div>
                        <p className="text-sm font-semibold">{formatRupiah(item.feeAmount)} · {item.isActive ? "Aktif" : "Nonaktif"}</p>
                      </div>
                      {canEdit && <details className="mt-1">
                        <summary className="min-h-11 cursor-pointer py-3 text-sm underline">Edit biaya dan status</summary>
                        <form action={saveClassAction} className="flex flex-wrap items-end gap-3 pb-2">
                          <input type="hidden" name="id" value={item.id} />
                          <input type="hidden" name="eventId" value={event.id} />
                          <Input name="feeAmount" label="Biaya (Rp)" type="number" value={item.feeAmount} />
                          {event.locked && <Input name="reason" label="Alasan perubahan SU" />}
                          <label className="inline-flex min-h-11 items-center gap-2 text-sm"><input name="isActive" type="checkbox" defaultChecked={item.isActive} /> Aktif</label>
                          <button className="primary">Simpan</button>
                        </form>
                      </details>}
                    </li>
                  ))}
                </ul>
                {(offset > 0 || rows.length > 20) && (
                  <nav aria-label="Halaman kelas" className="flex flex-wrap items-center gap-3 text-sm">
                    {offset > 0 && <Link className="inline-flex min-h-11 items-center underline" href={url({ page: String(offset / 20) })}>Sebelumnya</Link>}
                    <span>Halaman {offset / 20 + 1}</span>
                    {rows.length > 20 && <Link className="inline-flex min-h-11 items-center underline" href={url({ page: String(offset / 20 + 2) })}>Berikutnya</Link>}
                  </nav>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
