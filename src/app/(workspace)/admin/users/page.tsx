import { startImpersonation } from "@/actions/impersonation";
import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { Dialog } from "@/components/ui/dialog";
import { saveUserAction } from "@/actions/setup-actions";
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { contingents, db, users } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { listing, type Params } from "../_lib/list";

const roles = ["PANITIA", "ADMIN"] as const;
const roleTabs = [
  ["", "Semua Akun"],
  ["ADMIN", "Admin"],
  ["PANITIA", "Panitia"],
  ["KONTINGEN", "Kontingen"],
] as const;

export default async function AdminUsersPage(props: Params) {
  const session = await requireStaffSession(["ADMIN"]);
  const { id, offset, pager, q, status, like } = await listing(props);
  const [allUsers, roleCounts] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        role: users.role,
        suspended: users.suspended,
        phone: sql<string | null>`coalesce(${users.phone}, ${contingents.managerWhatsapp})`,
        unit: contingents.name,
      })
      .from(users)
      .leftJoin(contingents, sql`${contingents.id} = (select id from contingents where owner_user_id = ${users.id} order by (event_id::text = ${id}) desc, created_at desc, id limit 1)`)
      .where(
        sql`concat_ws(' ', ${users.name}, ${users.username}, ${users.email}) ilike ${like} and (${!status} or ${users.role}::text=${status})`,
      )
      .orderBy(users.name, users.id)
      .limit(21)
      .offset(offset),
    db.execute<{ role: string; count: number }>(
      sql`select role::text as role,count(*)::int as count from users group by role`,
    ),
  ]);
  const counts = new Map(roleCounts.rows.map((row) => [row.role, row.count]));
  const baseQuery = new URLSearchParams();
  baseQuery.set("event", id);
  if (q) baseQuery.set("q", q);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun staf dan kontingen, status aktif, serta hak aksesnya."
        actions={<AccountDialog />}
      />

      <div
        className="flex flex-wrap gap-2"
        aria-label="Filter berdasarkan peran"
      >
        {roleTabs.map(([role, label]) => {
          const params = new URLSearchParams(baseQuery);
          if (role) params.set("status", role);
          const active = status === role;
          const count = role
            ? (counts.get(role) ?? 0)
            : [...counts.values()].reduce((sum, n) => sum + n, 0);
          return (
            <Link
              key={role || "all"}
              href={`/admin/users${params.size ? `?${params}` : ""}`}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${active ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-white" : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-canvas)]"}`}
            >
              {label}{" "}
              <span className={`tabular-nums ${active ? "text-white/80" : "text-slate-500"}`}>
                ({count})
              </span>
            </Link>
          );
        })}
      </div>

      <Card>
        <form className="tools mb-4">
          <input type="hidden" name="event" value={id} />
          <input type="hidden" name="status" value={status} />
          <label>
            <input
              type="search"
              aria-label="Cari pengguna"
              name="q"
              defaultValue={q}
              placeholder="Cari data disini…"
            />
          </label>
          <Button type="submit">Cari</Button>
          {q && (
            <Link
              className="btn-secondary"
              href={`?event=${id}&status=${status}`}
            >
              Reset
            </Link>
          )}
        </form>
        {allUsers.length === 0 ? (
          <EmptyState message="Tidak ada pengguna yang sesuai." />
        ) : (
          <DataTable
            headers={[
              "Aktif",
              "Pengguna & Email",
              "Role",
              "Kontingen / Unit",
              "No. HP",
              "Aksi",
            ]}
          >
            {allUsers.slice(0, 20).map((user) => (
              <tr key={user.id}>
                <td>
                  <form action={saveUserAction}>
                    <input type="hidden" name="id" value={user.id} />
                    <input
                      type="hidden"
                      name="statusOnly"
                      value={user.suspended ? "activate" : "suspend"}
                    />
                    <button
                      type="submit"
                      role="switch"
                      aria-label={"Status akun " + user.name}
                      aria-checked={!user.suspended}
                      disabled={session.userId === user.id}
                      className={`btn-secondary !flex !h-6 !min-h-0 !w-12 !rounded-full !border-0 !p-0.5 ${user.suspended ? "!justify-start !bg-neutral-400" : "!justify-end !bg-[#20324a]"}`}
                    >
                      <span className="size-5 rounded-full bg-white" />
                    </button>
                  </form>
                </td>
                <td>
                  <strong>{user.name}</strong>
                  <small className="block muted">{user.username}{user.email && " · " + user.email}</small>
                </td>
                <td>
                  <Badge
                    variant={
                      user.role === "ADMIN"
                        ? "navy"
                        : user.role === "KONTINGEN"
                          ? "warning"
                          : "success"
                    }
                  >
                    {user.role}
                  </Badge>
                </td>
                <td>{user.unit || "—"}</td>
                <td>{user.phone || "—"}</td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <AccountDialog user={user} />
                    {!user.suspended && user.role !== "ADMIN" &&
                      <Dialog title="Masuk sebagai pengguna" label="Masuk Sebagai" className="btn-secondary">
                        <form action={startImpersonation} className="space-y-3">
                          <input type="hidden" name="userId" value={user.id} />
                          <input type="hidden" name="event" value={id} />
                          <p>Anda akan menggunakan akun {user.name}. Tindakan dicatat atas nama akun dan Admin.</p>
                          <label className="form-field">Alasan<input required name="reason" maxLength={500} /></label>
                          <button className="primary" type="submit">Mulai Penyamaran</button>
                        </form>
                      </Dialog>}
                  </div>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
        {pager(allUsers.length)}
      </Card>
    </div>
  );
}

type Account = Pick<
  typeof users.$inferSelect,
  "id" | "name" | "username" | "email" | "role" | "suspended"
> & { phone?: string | null };

function AccountDialog({ user }: { user?: Account }) {
  return (
    <Dialog
      title={user ? "Pengaturan akun" : "Tambah Akun"}
      className={user ? "btn-secondary" : "primary"}
      label={
        user ? (
          <>
            Atur Izin{" "}
            <img
              alt=""
              width={16}
              height={16}
              className="size-4 shrink-0"
              src="/joonbi/HiHiOutlinePencilAlt.svg"
            />
          </>
        ) : (
          "+ Tambah Akun"
        )
      }
    >
      <form action={saveUserAction} className="grid gap-4 sm:grid-cols-2">
        {user && <input type="hidden" name="id" value={user.id} />}
        <label className="form-field">
          Nama Lengkap
          <input name="name" defaultValue={user?.name} required />
        </label>
        <label className="form-field">
          Username
          <input name="username" autoComplete="off" defaultValue={user?.username} required minLength={3} maxLength={64} />
        </label>
        <label className="form-field">
          Email Pemulihan (Opsional)
          <input
            name="email"
            type="email"
            defaultValue={user?.email ?? ""}
          />
        </label>
        <label className="form-field">
          No. HP / WhatsApp (Opsional)
          <input
            name="phone"
            type="tel"
            defaultValue={user?.phone ?? ""}
            placeholder="08xxxxxxxxxx"
          />
        </label>
        <label className="form-field">
          Peran Akses
          <select name="role" defaultValue={user?.role ?? "PANITIA"}>
            {(user?.role === "KONTINGEN" ? ["KONTINGEN"] : roles).map(
              (role) => (
                <option key={role}>{role}</option>
              ),
            )}
          </select>
        </label>
        <label className="form-field sm:col-span-2">
          {user ? "Kata Sandi Baru (Opsional)" : "Kata Sandi Awal"}
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required={!user}
          />
        </label>
        {user?.suspended && (
          <label>
            <input type="checkbox" name="activate" /> Aktifkan akun ini
          </label>
        )}
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit">Simpan</Button>
        </div>
      </form>
    </Dialog>
  );
}
