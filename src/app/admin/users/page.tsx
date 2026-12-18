import { listing, type Params } from "../list";
import { sql } from "drizzle-orm";
import { db, users } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveUserAction } from "@/actions/setup-actions";

const roles = ["PANITIA", "ADMIN", "SUPER_ADMIN"] as const;
const cls = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
export default async function AdminUsersPage(props: Params) {
  await requireStaffSession(["SUPER_ADMIN"]);
  const { offset, pager, filters, status, like } = await listing(props);
  const allUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      suspended: users.suspended,
    })
    .from(users)
    .where(
      sql`concat_ws(' ',name,email) ilike ${like} and (${!status} or role::text=${status})`,
    )
    .orderBy(users.name, users.id)
    .limit(21)
    .offset(offset);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Pengelolaan pengguna</h1>
      <form
        action={saveUserAction}
        className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"
      >
        <h2 className="text-lg font-bold sm:col-span-2">Tambah pengguna</h2>
        <input
          className={cls}
          aria-label="Nama"
          name="name"
          placeholder="Nama"
          required
        />
        <input
          className={cls}
          aria-label="Email"
          name="email"
          type="email"
          placeholder="Email"
          required
        />
        <input
          className={cls}
          aria-label="Kata sandi"
          name="password"
          type="password"
          placeholder="Password (minimal 8 karakter)"
          minLength={8}
          required
        />
        <select className={cls} aria-label="Peran" name="role">
          {roles.map((role) => (
            <option key={role}>{role}</option>
          ))}
        </select>
        <button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white sm:col-span-2">
          Tambah pengguna
        </button>
        <button type="reset">Batal</button>
      </form>
      <section className="space-y-3">
        {filters([...roles, "KONTINGEN"])}
        {!allUsers.length && <p>Tidak ada pengguna yang sesuai.</p>}
        {allUsers.slice(0, 20).map((user) => (
          <form
            action={saveUserAction}
            key={user.id}
            className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_180px_1fr_auto_auto] sm:items-center"
          >
            {user.suspended && (
              <label className="sm:col-span-full text-amber-800">
                <input type="checkbox" name="activate" /> Akun nonaktif.
                Aktifkan dengan peran yang dipilih
              </label>
            )}
            <input type="hidden" name="id" value={user.id} />
            <input
              className={cls}
              aria-label="Nama"
              name="name"
              defaultValue={user.name}
              required
            />
            <input
              className={cls}
              aria-label="Email"
              name="email"
              type="email"
              defaultValue={user.email}
              required
            />
            <select
              className={cls}
              aria-label="Peran"
              name="role"
              defaultValue={user.role}
            >
              {user.role === "KONTINGEN" ? (
                <option>KONTINGEN</option>
              ) : (
                roles.map((role) => <option key={role}>{role}</option>)
              )}
            </select>
            <input
              className={cls}
              aria-label="Kata sandi"
              name="password"
              type="password"
              placeholder="Password baru (opsional)"
              minLength={8}
            />
            <button className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">
              Simpan
            </button>
            <button type="reset">Batal</button>
          </form>
        ))}
        {pager(allUsers.length)}
      </section>
    </div>
  );
}
