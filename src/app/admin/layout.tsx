import Link from "next/link";
import {
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Receipt,
  Scale,
} from "lucide-react";
import { logoutAction } from "@/actions/auth-actions";
import { requireStaffSession } from "@/lib/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaffSession();

  const canVerify =
    staff.role === "SUPER_ADMIN" || staff.role === "ADMIN_VERIFIKASI";
  const canWeighIn =
    staff.role === "SUPER_ADMIN" || staff.role === "PETUGAS_TIMBANG";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-red-600 flex items-center justify-center font-black text-xs"
            >
              ADM
            </Link>
            <div>
              <div className="text-sm font-bold leading-tight">
                Panel Panitia & Admin
              </div>
              <div className="text-[11px] text-slate-400">{staff.name}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">
              {staff.role}
            </span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </form>
          </div>
        </div>

        <div className="border-t border-slate-900 bg-slate-900/60">
          <nav className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Ringkasan
            </Link>
            {canVerify && (
              <>
                <Link
                  href="/admin/payments"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  Validasi Pembayaran & Revisi
                </Link>
                <Link
                  href="/admin/athletes"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Validasi Berkas Atlet
                </Link>
              </>
            )}
            {canWeighIn && (
              <Link
                href="/admin/weigh-in"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                <Scale className="w-3.5 h-3.5" />
                Timbang Badan Otomatis
              </Link>
            )}
            {staff.role === "SUPER_ADMIN" && <>
              <Link href="/admin/setup" className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap">Event & Kelas</Link>
              <Link href="/admin/users" className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap">Pengguna</Link>
            </>}
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  );
}
