import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { registrationIsOpen } from "@/lib/event-registration";
import { change } from "@/lib/tournament";
import { DataTable, EmptyState, PageHeader } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";

async function saveOfficial(form: FormData) {
  "use server";
  const user = await requireSession();
  if (user.role !== "KONTINGEN" || !user.contingentId) redirect("/login");
  const name = String(form.get("name") ?? "").trim();
  const duty = String(form.get("duty"));
  const id = String(form.get("id") ?? "");
  if (
    !name ||
    name.length > 120 ||
    !["Pelatih", "Ofisial", "Manajer"].includes(duty)
  )
    redirect("/dashboard/officials?error=1");
  const saved = await change(user, form, async (tx) => {
    const [team] = (
      await tx.execute<{ event_id: string }>(sql`
      select c.event_id from contingents c join events on events.id=c.event_id
      where c.id=${user.contingentId} and c.owner_user_id=${user.userId} and c.status='UNLOCKED'
      and not tournament.is_locked(events) and (${!!id} or c.admin_override_open or ${registrationIsOpen}) for update`)
    ).rows;
    if (!team) return false;
    const result = await tx.execute(
      id
        ? sql`update tournament.officials set name=${name},duty=${duty}
      where team=${user.contingentId} and id::text=${id} and event_id=${team.event_id}`
        : sql`insert into tournament.officials(event_id,team,name,duty) values(${team.event_id},${user.contingentId},${name},${duty}) on conflict do nothing`,
    );
    return result.rowCount === 1;
  }).catch((error) => {
    if (error?.cause?.code === "23505") return false;
    throw error;
  });
  redirect(saved ? "/dashboard/officials" : "/dashboard/officials?error=1");
}

type Official = { id: string; name: string; duty: string };
function Editor({ person }: { person?: Official }) {
  return (
    <Dialog
      title="Coach & Official"
      label={person ? "Edit" : "+ Tambah Coach / Official"}
      className={person ? "btn-secondary" : "primary"}
    >
      <form action={saveOfficial} className="grid gap-4">
        <input type="hidden" name="id" value={person?.id ?? ""} />
        <label className="form-field">
          Nama Lengkap
          <input
            name="name"
            defaultValue={person?.name}
            maxLength={120}
            required
          />
        </label>
        <label className="form-field">
          Jabatan
          <select name="duty" defaultValue={person?.duty}>
            <option>Pelatih</option>
            <option>Ofisial</option>
            <option>Manajer</option>
          </select>
        </label>
        <button type="submit">Simpan</button>
      </form>
    </Dialog>
  );
}

export default async function Officials({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string }>;
}) {
  const user = await requireSession();
  const { q = "", error } = await searchParams;
  const [team] = (
    await db.execute<{
      locked: boolean;
    }>(sql`select tournament.is_locked(e) locked from events e join contingents c on c.event_id=e.id
    where c.id=${user.contingentId ?? null} and c.owner_user_id=${user.userId} and c.status='UNLOCKED'`)
  ).rows;
  if (!team) redirect("/dashboard");
  const people = (
    await db.execute<Official>(
      sql`select id,name,duty from tournament.officials where team=${user.contingentId} and concat_ws(' ',name,duty) ilike ${"%" + q + "%"} order by name`,
    )
  ).rows;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Data Coach & Official"
        description="Kelola daftar pelatih, official, dan manajer kontingen."
        actions={!team.locked && <Editor />}
      />
      {error && (
        <p role="alert" className="alert-error">
          Data belum tersimpan. Periksa nama, jabatan, dan status event.
        </p>
      )}
      <section className="panel space-y-4">
        <form className="tools">
          <label>
            <input
              type="search"
              name="q"
              aria-label="Cari nama"
              defaultValue={q}
              placeholder="Cari data disini…"
            />
          </label>
          <button type="submit">Cari</button>
        </form>
        {people.length ? (
          <DataTable headers={["Nama", "Jabatan", "Aksi"]}>
            {people.map((person) => (
              <tr key={person.id}>
                <td>{person.name}</td>
                <td>{person.duty}</td>
                <td>{!team.locked && <Editor person={person} />}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <EmptyState message="Belum ada data coach atau official yang sesuai." />
        )}
      </section>
    </div>
  );
}
