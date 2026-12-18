import Link from "next/link";
import {
  athletes,
  competitionEntries,
  contingents,
  db,
  invoices,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { formatRupiah } from "@/lib/taekwondo";

export default async function AdminOverviewPage() {
  const staff = await requireStaffSession();

  const [allContingents, allAthletes, allEntries, allInvoices] =
    await Promise.all([
      db.select().from(contingents),
      db.select().from(athletes),
      db.select().from(competitionEntries),
      db.select().from(invoices),
    ]);

  const unlockedContingents = allContingents.filter(
    (c) => c.status === "UNLOCKED"
  ).length;
  const waitingInvoices = allInvoices.filter(
    (i) => i.status === "WAITING_CONFIRMATION"
  ).length;
  const approvedRevenue = allInvoices
    .filter((i) => i.status === "APPROVED")
    .reduce((sum, i) => sum + i.totalAmount, 0);
  const pendingDocs = allAthletes.filter(
    (a) => a.docStatus === "PENDING"
  ).length;
  const lockedEntries = allEntries.filter(
    (e) => e.status === "PAID_LOCKED"
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Dashboard Operasional Kejuaraan
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Login sebagai <strong>{staff.name}</strong> ({staff.role})
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Antrean Bukti Transfer
          </div>
          <div className="text-3xl font-extrabold text-amber-600 mt-2">
            {waitingInvoices}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Menunggu validasi panitia
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Kontingen Terdaftar
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {allContingents.length}
          </div>
          <div className="text-xs text-emerald-700 font-medium mt-1">
            {unlockedContingents} kontingen aktif (unlocked)
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Atlet & Berkas
          </div>
          <div className="text-3xl font-extrabold text-slate-900 mt-2">
            {allAthletes.length}
          </div>
          <div className="text-xs text-blue-700 font-medium mt-1">
            {pendingDocs} berkas siap diperiksa • {lockedEntries} partai lunas
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Total Dana Terverifikasi
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            {formatRupiah(approvedRevenue)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Akumulasi kontingen + atlet + revisi
          </div>
        </div>
      </div>

      {staff.role === "SUPER_ADMIN" && <div className="grid sm:grid-cols-2 gap-4">
        <Link href="/admin/setup" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-600 transition"><h3 className="font-bold text-slate-900 text-sm">Event, Kelas & Jadwal</h3><p className="text-xs text-slate-500 mt-1">Buat event, atur biaya, kelas, dan jadwal timbang.</p></Link>
        <Link href="/admin/users" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-600 transition"><h3 className="font-bold text-slate-900 text-sm">Pengguna</h3><p className="text-xs text-slate-500 mt-1">Tambah akun, ubah peran, atau reset password.</p></Link>
      </div>}
      <div className="grid sm:grid-cols-3 gap-4">
        <Link
          href="/admin/payments"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-600 transition"
        >
          <h3 className="font-bold text-slate-900 text-sm">
            Validasi Pembayaran & Buka Kunci Kontingen
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Approve bukti transfer kontingen, batch atlet, dan tiket pindah
            kelas.
          </p>
        </Link>

        <Link
          href="/admin/athletes"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-600 transition"
        >
          <h3 className="font-bold text-slate-900 text-sm">
            Cek Kelengkapan Berkas Atlet
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Periksa Pas Foto, Akta/KK, dan Sertifikat Sabuk tiap atlet.
          </p>
        </Link>

        <Link
          href="/admin/weigh-in"
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-600 transition"
        >
          <h3 className="font-bold text-slate-900 text-sm">
            Meja Timbang Badan Otomatis
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Daftar timbang badan Kyorugi otomatis terurut sesuai jadwal sesi &
            kelas.
          </p>
        </Link>
      </div>
    </div>
  );
}
