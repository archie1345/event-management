import { db, users } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { saveUserAction } from "@/actions/setup-actions";

const roles = ["SUPER_ADMIN", "ADMIN_VERIFIKASI", "PETUGAS_TIMBANG", "OPERATOR", "KONTINGEN"] as const;
const cls = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
export default async function AdminUsersPage() {
  await requireStaffSession(["SUPER_ADMIN"]);
  const allUsers = await db.select().from(users);
  return <div className="space-y-6"><h1 className="text-2xl font-bold">Pengelolaan pengguna</h1>
    <form action={saveUserAction} className="grid gap-3 rounded-2xl border bg-white p-5 sm:grid-cols-2"><h2 className="text-lg font-bold sm:col-span-2">Tambah pengguna</h2>
      <input className={cls} name="name" placeholder="Nama" required /><input className={cls} name="email" type="email" placeholder="Email" required />
      <input className={cls} name="password" type="password" placeholder="Password (minimal 8 karakter)" minLength={8} required />
      <select className={cls} name="role">{roles.map((role) => <option key={role}>{role}</option>)}</select><button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white sm:col-span-2">Tambah pengguna</button>
    </form>
    <section className="space-y-3">{allUsers.map((user) => <form action={saveUserAction} key={user.id} className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-[1fr_1fr_200px_1fr_auto] sm:items-center">
      <input type="hidden" name="id" value={user.id} /><input className={cls} name="name" defaultValue={user.name} required /><input className={cls} name="email" type="email" defaultValue={user.email} required />
      <select className={cls} name="role" defaultValue={user.role}>{roles.map((role) => <option key={role}>{role}</option>)}</select><input className={cls} name="password" type="password" placeholder="Password baru (opsional)" minLength={8} /><button className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">Simpan</button>
    </form>)}</section>
  </div>;
}
