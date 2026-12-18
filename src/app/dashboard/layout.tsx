import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Lock,
  LogOut,
  Receipt,
  Trophy,
  Users,
} from "lucide-react";
import { logoutAction } from "@/actions/auth-actions";
import { contingents, db } from "@/db";
import { requireSession } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  if (session.role !== "KONTINGEN" || !session.contingentId) {
    redirect("/admin");
  }

  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId));

  if (!contingent) {
    redirect("/login");
  }

  const isUnlocked = contingent.status === "UNLOCKED";

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-600 to-blue-700 flex items-center justify-center font-black text-xs"
            >
              TKD
            </Link>
            <div>
              <div className="text-sm font-bold leading-tight">
                {contingent.name}
              </div>
              <div className="text-[11px] text-slate-400">
                {contingent.city}, {contingent.province}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {contingent.status === "UNLOCKED" && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Kontingen Aktif
              </span>
            )}
            {contingent.status === "PENDING_VERIFICATION" && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Clock className="w-3.5 h-3.5" />
                Menunggu Validasi
              </span>
            )}
            {contingent.status === "LOCKED" && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-300 border border-red-500/30">
                <Lock className="w-3.5 h-3.5" />
                Terkunci
              </span>
            )}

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

        {/* Sub-navigation */}
        <div className="border-t border-slate-900 bg-slate-900/60">
          <nav className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto py-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Ringkasan
            </Link>
            <Link
              href={isUnlocked ? "/dashboard/athletes" : "/dashboard"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                isUnlocked
                  ? "text-slate-200 hover:bg-slate-800"
                  : "text-slate-500 cursor-not-allowed"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Data Atlet & Berkas {!isUnlocked && "🔒"}
            </Link>
            <Link
              href={isUnlocked ? "/dashboard/entries" : "/dashboard"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                isUnlocked
                  ? "text-slate-200 hover:bg-slate-800"
                  : "text-slate-500 cursor-not-allowed"
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              Daftar Kelas (Smart Search) {!isUnlocked && "🔒"}
            </Link>
            <Link
              href="/dashboard/invoices"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <Receipt className="w-3.5 h-3.5" />
              Tagihan & Pembayaran
            </Link>
          <Link className="whitespace-nowrap text-sm font-bold" href="/admin/live">Mutasi Atlet</Link></nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {children}
      </main>
    </div>
  );
}
