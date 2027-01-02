import { ClassCatalog } from "./catalog";
import { Dialog } from "@/components/ui/dialog";
import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { and, eq, sql } from "drizzle-orm";
import {
  ageCategoryEnum,
  classGenderEnum,
  competitionClasses,
  db,
  disciplineEnum,
  levelEnum,
  pricingUnitEnum,
  teamTypeEnum,
} from "@/db";
import { saveClassAction } from "@/actions/setup-actions";
import { requireStaffSession } from "@/lib/auth";
import { formatRupiah } from "@/lib/taekwondo";
import { listing, StatusBadge, type Params } from "../_lib/list";

const ages = [
  ["PRA_CADET", "Pra-Cadet"],
  ["CADET", "Cadet"],
  ["JUNIOR", "Junior"],
  ["SENIOR", "Senior"],
  ["UNDER_17", "Under 17"],
  ["OVER_17", "Over 17"],
  ["OPEN", "Open"],
] as const;

const levels = [
  ["PRESTASI", "Prestasi"],
  ["PEMULA", "Pemula"],
] as const;

function Input({
  name,
  label,
  type = "text",
  value,
  optional,
}: {
  name: string;
  label: string;
  type?: string;
  value?: string | number;
  optional?: boolean;
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      <input
        name={name}
        type={type}
        min={type === "number" ? (name === "feeAmount" ? 0 : 1) : undefined}
        step={
          name === "minWeightKg" || name === "maxWeightKg" ? "0.1" : undefined
        }
        defaultValue={value}
        required={!optional}
      />
    </label>
  );
}

export default async function ClassesPage(props: Params) {
  const staff = await requireStaffSession(["ADMIN"]);
  const params = await props.searchParams;
  if (params.view !== "event") return <ClassCatalog params={params} />;
  const { event, q, like, status, offset, page } = await listing(props);
  const age = ages.find(([key]) => key === params.age) ?? ages[0];
  const level = levels.find(([key]) => key === params.level) ?? levels[0];
  const ageKey: (typeof ageCategoryEnum.enumValues)[number] = age[0];
  const levelKey: (typeof levelEnum.enumValues)[number] = level[0];

  const url = (overrides: Record<string, string>) =>
    "/admin/classes?" +
    new URLSearchParams({
      view: "event",
      event: event?.id ?? "",
      age: ageKey,
      level: levelKey,
      q,
      status,
      ...overrides,
    });

  const canEdit = !!event && (!event.locked || staff.role === "ADMIN");
  const rows = event
    ? await db
        .select()
        .from(competitionClasses)
        .where(
          and(
            eq(competitionClasses.eventId, event.id),
            eq(competitionClasses.ageCategory, ageKey),
            eq(competitionClasses.level, levelKey),
            sql`concat_ws(' ', code, search_label) ilike ${like}`,
            status === "AKTIF" || status === "NONAKTIF"
              ? eq(competitionClasses.isActive, status === "AKTIF")
              : undefined,
          ),
        )
        .orderBy(competitionClasses.code)
        .limit(21)
        .offset(offset)
    : [];

  if (!event) {
    return (
      <section className="panel empty-state space-y-3">
        <h1>Belum ada event</h1>
        <p>
          Tambahkan event terlebih dahulu sebelum mengatur kelas pertandingan.
        </p>
        <div>
          <Link className="primary" href="/admin/setup?event=new">
            Tambah Event
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="overline">DATA EVENT · {event.name}</p>
          <h1 className="mt-1">Kelas Pertandingan</h1>
          <p className="muted text-sm mt-1">
            Kelola katalog kelas Kyorugi dan Poomsae, batas berat badan, tarif
            pendaftaran, dan status aktif.
          </p>
        </div>
        <div className="row-actions">
          <Link
            className="btn-secondary"
            href={`/admin/weigh-in/schedule?event=${event.id}`}
          >
            Jadwal Timbang Kelas
          </Link>
          <Link
            className="btn-secondary"
            href={`/admin/setup?event=${event.id}`}
          >
            Pengaturan Event
          </Link>
        </div>
      </div>

      <section className="panel space-y-4">
        <div className="space-y-3 pb-4 border-b border-slate-200/80">
          <nav
            aria-label="Kategori usia"
            className="flex flex-wrap items-center gap-2"
          >
            {ages.map(([key, label]) => (
              <Link
                key={key}
                href={url({ age: key, page: "1" })}
                aria-current={ageKey === key ? "page" : undefined}
                className={ageKey === key ? "primary" : "btn-secondary"}
              >
                {label}
              </Link>
            ))}
          </nav>

          <nav
            aria-label="Divisi kelas"
            className="flex flex-wrap items-center gap-2"
          >
            {levels.map(([key, label]) => (
              <Link
                key={key}
                href={url({ level: key, page: "1" })}
                aria-current={levelKey === key ? "page" : undefined}
                className={levelKey === key ? "primary" : "btn-secondary"}
              >
                Divisi {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="filter-shell">
          <form className="tools" action="/admin/classes">
            <input type="hidden" name="view" value="event" />
            <input type="hidden" name="event" value={event.id} />
            <input type="hidden" name="age" value={ageKey} />
            <input type="hidden" name="level" value={levelKey} />
            <label>
              Cari Kelas
              <input
                key={q}
                name="q"
                type="search"
                placeholder="Kode atau nama kelas…"
                defaultValue={q}
              />
            </label>
            <label>
              Status
              <select key={status} name="status" defaultValue={status}>
                <option value="">Semua status</option>
                <option value="AKTIF">Aktif</option>
                <option value="NONAKTIF">Nonaktif</option>
              </select>
            </label>
            <button type="submit" className="primary">
              Terapkan
            </button>
            {(q || status) && (
              <Link
                className="btn-secondary"
                href={url({ q: "", status: "", page: "1" })}
              >
                Reset
              </Link>
            )}
          </form>

          {(q || status) && (
            <div className="applied-filters">
              <span>Filter aktif:</span>
              <span className="filter-chip">
                {age[1]} · {level[1]}
              </span>
              {q && (
                <Link className="filter-chip" href={url({ q: "", page: "1" })}>
                  Kata kunci: &ldquo;{q}&rdquo; ×
                </Link>
              )}
              {status && (
                <Link
                  className="filter-chip"
                  href={url({ status: "", page: "1" })}
                >
                  Status: {status} ×
                </Link>
              )}
            </div>
          )}
        </div>

        {!canEdit && (
          <div className="alert-error" role="status">
            Event terkunci pada H+1. Hanya Admin yang dapat menambah
            atau mengubah kelas pertandingan.
          </div>
        )}

        {canEdit && (
          <Dialog
            title="Tambah Kelas"
            label={
              <>
                {" "}
                + Tambah Kelas {age[1]} · {level[1]}{" "}
              </>
            }
            className="primary"
          >
            <form
              action={saveClassAction}
              className="grid gap-4 pt-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              <input type="hidden" name="eventId" value={event.id} />
              <input type="hidden" name="ageCategory" value={ageKey} />
              <input type="hidden" name="level" value={levelKey} />
              <Input name="code" label="Kode Unik Kelas" />
              <Input name="searchLabel" label="Nama / Label Kelas" />
              <Input
                name="feeAmount"
                label="Biaya Pendaftaran (Rp)"
                type="number"
                value={0}
              />
              {(
                [
                  ["discipline", "Disiplin", disciplineEnum.enumValues],
                  ["gender", "Gender", classGenderEnum.enumValues],
                  ["teamType", "Format Tim", teamTypeEnum.enumValues],
                  ["pricingUnit", "Satuan Tarif", pricingUnitEnum.enumValues],
                ] as const
              ).map(([name, label, values]) => (
                <label className="form-field" key={name}>
                  <span>{label}</span>
                  <select name={name}>
                    {values.map((value) => (
                      <option key={value} value={value}>
                        {value.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <Input
                name="count"
                label="Jumlah Atlet per Nomor"
                type="number"
                value={1}
              />
              <Input
                name="minWeightKg"
                label="Berat Minimum (kg, opsional)"
                type="number"
                optional
              />
              <Input
                name="maxWeightKg"
                label="Berat Maksimum (kg, opsional)"
                type="number"
                optional
              />
              {event.locked && (
                <Input name="reason" label="Alasan Override Admin (Wajib)" />
              )}
              <div className="row-actions sm:col-span-2 lg:col-span-3 pt-2">
                <button type="submit" className="primary">
                  Simpan Kelas Baru
                </button>
                <button type="reset" className="btn-secondary">
                  Batal
                </button>
              </div>
            </form>
          </Dialog>
        )}

        {rows.length === 0 ? (
          <div className="empty-state">
            Belum ada kelas untuk kategori {age[1]} · {level[1]} yang sesuai
            dengan filter.
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Kelas</th>
                  <th>Disiplin & Format</th>
                  <th>Batas Berat</th>
                  <th>Biaya</th>
                  <th>Status</th>
                  {canEdit && <th>Tindakan</th>}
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
                      <strong>{item.searchLabel}</strong>
                    </td>
                    <td>
                      {item.discipline.replaceAll("_", " ")} · {item.teamType} (
                      {item.gender})
                    </td>
                    <td>{item.weightLabel || "—"}</td>
                    <td>
                      {formatRupiah(item.feeAmount)}
                      <div className="muted text-xs">
                        {item.pricingUnit === "PER_ATHLETE"
                          ? "per atlet"
                          : "per nomor"}
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        value={item.isActive ? "AKTIF" : "NONAKTIF"}
                      />
                    </td>
                    {canEdit && (
                      <td>
                        <Dialog
                          title="Ubah tarif / status"
                          label={<> Ubah tarif / status </>}
                          className="btn-secondary"
                        >
                          <form
                            action={saveClassAction}
                            className="grid gap-2 pt-2 min-w-[220px]"
                          >
                            <input type="hidden" name="id" value={item.id} />
                            <input
                              type="hidden"
                              name="eventId"
                              value={event.id}
                            />
                            <Input
                              name="feeAmount"
                              label="Biaya (Rp)"
                              type="number"
                              value={item.feeAmount}
                            />
                            {event.locked && (
                              <Input name="reason" label="Alasan Override Admin" />
                            )}
                            <label className="checkbox-row">
                              <input
                                name="isActive"
                                type="checkbox"
                                defaultChecked={item.isActive}
                              />
                              <span>Kelas aktif untuk pendaftaran</span>
                            </label>
                            <div className="row-actions">
                              <button type="submit" className="primary">
                                Simpan
                              </button>
                              <button type="reset" className="btn-secondary">
                                Batal
                              </button>
                            </div>
                          </form>
                        </Dialog>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </RecordTable>
          </div>
        )}

        {(offset > 0 || rows.length > 20) && (
          <nav aria-label="Halaman kelas" className="pager-bar">
            <span>Halaman {page}</span>
            <div className="pager-controls">
              {offset > 0 && (
                <Link
                  className="btn-secondary"
                  href={url({ page: String(page - 1) })}
                >
                  ‹ Sebelumnya
                </Link>
              )}
              {rows.length > 20 && (
                <Link
                  className="btn-secondary"
                  href={url({ page: String(page + 1) })}
                >
                  Berikutnya ›
                </Link>
              )}
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
