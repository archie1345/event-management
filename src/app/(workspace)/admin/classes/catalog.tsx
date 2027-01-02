import { and, eq, ilike, sql } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { DataTable, EmptyState, PageHeader } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import {
  db,
  masterAgeDivisions,
  masterCategories,
  masterClasses,
  masterClassifications,
  classGenderEnum,
  teamTypeEnum,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { change, check, userError } from "@/lib/tournament";
import { formatRupiah } from "@/lib/taekwondo";

async function saveCatalogClass(form: FormData) {
  "use server";
  const admin = await requireStaffSession(["ADMIN"]);
  const fields = z.object({
    code: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(200),
    divisionId: z.uuid(),
    classificationId: z.uuid(),
    categoryId: z.uuid(),
    gender: z.enum(classGenderEnum.enumValues),
    teamType: z.enum(teamTypeEnum.enumValues),
    defaultFee: z.coerce.number().int().min(0).max(2147483647),
    count: z.coerce.number().int().min(1).max(20),
  });

  try {
    const { count, ...data } = fields.parse(Object.fromEntries(form));
    const id = form.get("id");
    const weight = (key: string) => {
      const value = String(form.get(key) ?? "").trim();
      return value ? z.coerce.number().positive().max(500).parse(value) : null;
    };
    const hasWeightLimit = form.has("hasWeightLimit");
    const min = hasWeightLimit ? weight("minWeightKg") : null;
    const max = hasWeightLimit ? weight("maxWeightKg") : null;
    check(
      !hasWeightLimit ||
        ((min !== null || max !== null) &&
          (min === null || max === null || min < max)),
      "Isi batas berat yang valid.",
    );
    check(
      data.teamType === "INDIVIDUAL"
        ? count === 1
        : data.teamType === "PAIR"
          ? count === 2
          : count >= 2,
      "Periksa jumlah atlet.",
    );
    const values = {
      ...data,
      minAthletes: count,
      maxAthletes: count,
      hasWeightLimit,
      minWeightKg: min,
      maxWeightKg: max,
      weightLabel:
        min === null
          ? max === null
            ? null
            : `≤ ${max} kg`
          : max === null
            ? `> ${min} kg`
            : `${min}–${max} kg`,
      isActive: form.has("isActive"),
    };
    await change(admin, form, async (tx) => {
      if (id)
        await tx
          .update(masterClasses)
          .set(values)
          .where(eq(masterClasses.id, z.uuid().parse(id)));
      else await tx.insert(masterClasses).values(values);
    });
  } catch (error) {
    redirect(
      `/admin/classes?error=${encodeURIComponent(userError(error, "Periksa kode, kategori, dan data kelas."))}`,
    );
  }
  redirect("/admin/classes?saved=1");
}

export async function ClassCatalog({
  params,
}: {
  params: Record<string, string>;
}) {
  const page = Math.min(100000, Math.max(1, Number.parseInt(params.page) || 1));
  const q = params.q?.trim() ?? "";
  const [divisions, classifications, categories] = await Promise.all([
    db
      .select()
      .from(masterAgeDivisions)
      .orderBy(masterAgeDivisions.sortOrder, masterAgeDivisions.code),
    db
      .select()
      .from(masterClassifications)
      .orderBy(masterClassifications.sortOrder, masterClassifications.code),
    db
      .select()
      .from(masterCategories)
      .orderBy(masterCategories.sortOrder, masterCategories.code),
  ]);
  const classification = classifications.find(
    (row) => row.id === params.classification,
  );
  const rows = await db
    .select()
    .from(masterClasses)
    .where(
      and(
        ilike(sql`concat_ws(' ', code, name)`, `%${q}%`),
        classification
          ? eq(masterClasses.classificationId, classification.id)
          : undefined,
        ["active", "inactive"].includes(params.status)
          ? eq(masterClasses.isActive, params.status === "active")
          : undefined,
      ),
    )
    .orderBy(masterClasses.code, masterClasses.id)
    .limit(21)
    .offset((page - 1) * 20);
  const choices = [
    ["divisionId", "Divisi Usia", divisions],
    ["classificationId", "Klasifikasi", classifications],
    ["categoryId", "Kategori", categories],
  ] as const;
  const url = (overrides: Record<string, string>) =>
    "/admin/classes?" +
    new URLSearchParams({
      q,
      classification: classification?.id ?? "",
      status: params.status ?? "",
      ...overrides,
    });

  const editor = (row?: typeof masterClasses.$inferSelect) => (
    <Dialog
      title={row ? "Edit Kelas" : "Tambah Kelas"}
      label={row ? "Edit" : "+ Tambah Kelas"}
      className={row ? "btn-secondary" : "primary"}
    >
      <form action={saveCatalogClass} className="grid gap-4 sm:grid-cols-2">
        {row && <input type="hidden" name="id" value={row.id} />}
        <label className="form-field">
          Kode
          <input name="code" defaultValue={row?.code} required maxLength={80} />
        </label>
        <label className="form-field">
          Nama Kelas
          <input
            name="name"
            defaultValue={row?.name}
            required
            maxLength={200}
          />
        </label>
        {choices.map(([key, label, options]) => (
          <label key={key} className="form-field">
            {label}
            <select name={key} defaultValue={row?.[key] ?? ""} required>
              <option value="" disabled>
                Pilih
              </option>
              {options
                .filter((option) => option.isActive || option.id === row?.[key])
                .map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
            </select>
          </label>
        ))}
        <label className="form-field">
          Gender
          <select name="gender" defaultValue={row?.gender ?? "M"}>
            <option value="M">Putra</option>
            <option value="F">Putri</option>
            <option value="MIXED">Campuran</option>
          </select>
        </label>
        <label className="form-field">
          Tipe Tim
          <select name="teamType" defaultValue={row?.teamType ?? "INDIVIDUAL"}>
            <option value="INDIVIDUAL">Individu</option>
            <option value="PAIR">Pasangan</option>
            <option value="TEAM">Tim</option>
          </select>
        </label>
        <label className="form-field">
          Jumlah Atlet
          <input
            name="count"
            type="number"
            min={1}
            max={20}
            defaultValue={row?.maxAthletes ?? 1}
            required
          />
        </label>
        <label className="form-field">
          Harga Dasar
          <input
            name="defaultFee"
            type="number"
            min={0}
            max={2147483647}
            defaultValue={row?.defaultFee ?? 0}
            required
          />
        </label>
        <label className="checkbox-row">
          <input
            name="isActive"
            type="checkbox"
            defaultChecked={row?.isActive ?? true}
          />
          Aktif
        </label>
        <div className="space-y-2 sm:col-span-2">
          <label className="checkbox-row">
            <input
              name="hasWeightLimit"
              type="checkbox"
              defaultChecked={row?.hasWeightLimit}
            />
            Pakai Batas Berat
          </label>
          <div className="grid gap-3 sm:grid-cols-2 [label:has(input:not(:checked))+&]:hidden">
            <label className="form-field">
              Berat Minimum (kg)
              <input
                name="minWeightKg"
                type="number"
                min={0.1}
                max={500}
                step={0.1}
                defaultValue={row?.minWeightKg ?? ""}
              />
            </label>
            <label className="form-field">
              Berat Maksimum (kg)
              <input
                name="maxWeightKg"
                type="number"
                min={0.1}
                max={500}
                step={0.1}
                defaultValue={row?.maxWeightKg ?? ""}
              />
            </label>
          </div>
        </div>
        <button type="submit" className="primary sm:col-start-2">
          Simpan Kelas
        </button>
      </form>
    </Dialog>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kelas Pertandingan"
        description="Kelola katalog kelas untuk semua kejuaraan."
        actions={editor()}
      />
      {params.error && (
        <p role="alert" className="alert-error">
          {params.error}
        </p>
      )}
      {params.saved && (
        <p role="status" className="alert-ok">
          Kelas disimpan.
        </p>
      )}
      <nav className="flex flex-wrap gap-2" aria-label="Klasifikasi">
        <Link
          className={classification ? "btn-secondary" : "primary"}
          href={url({ classification: "" })}
        >
          Semua
        </Link>
        {classifications.map(({ id, name }) => (
          <Link
            key={id}
            className={classification?.id === id ? "primary" : "btn-secondary"}
            href={url({ classification: id })}
          >
            {name}
          </Link>
        ))}
      </nav>
      <section className="panel space-y-4">
        <form className="tools">
          <input
            name="classification"
            type="hidden"
            value={classification?.id ?? ""}
          />
          <label>
            <input
              name="q"
              type="search"
              defaultValue={q}
              aria-label="Cari kelas"
              placeholder="Cari kode atau nama kelas…"
            />
          </label>
          <label>
            <select
              name="status"
              defaultValue={params.status ?? ""}
              aria-label="Status kelas"
            >
              <option value="">Semua status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </label>
          <button type="submit">Cari</button>
        </form>
        {rows.length ? (
          <DataTable
            headers={[
              "Kode",
              "Nama Kelas",
              "Divisi",
              "Klasifikasi",
              "Kategori",
              "Berat",
              "Harga Dasar",
              "Status",
              "Aksi",
            ]}
          >
            {rows.slice(0, 20).map((row) => (
              <tr key={row.id}>
                <td>{row.code}</td>
                <td>{row.name}</td>
                <td>
                  {divisions.find((item) => item.id === row.divisionId)?.name}
                </td>
                <td>
                  {
                    classifications.find(
                      (item) => item.id === row.classificationId,
                    )?.name
                  }
                </td>
                <td>
                  {categories.find((item) => item.id === row.categoryId)?.name}
                </td>
                <td>{row.weightLabel ?? "—"}</td>
                <td>{formatRupiah(row.defaultFee)}</td>
                <td>{row.isActive ? "Aktif" : "Nonaktif"}</td>
                <td>{editor(row)}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState message="Kelas tidak ditemukan." />
        )}
        <nav className="pager-bar" aria-label="Halaman kelas">
          {page > 1 && (
            <Link
              className="btn-secondary"
              href={url({ page: String(page - 1) })}
            >
              Sebelumnya
            </Link>
          )}
          <span>Halaman {page}</span>
          {rows.length > 20 && (
            <Link
              className="btn-secondary"
              href={url({ page: String(page + 1) })}
            >
              Berikutnya
            </Link>
          )}
        </nav>
      </section>
    </div>
  );
}
