import Link from "next/link";
import {
  CheckCircle2,
  Lock,
  Scale,
  Search,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { getSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getSession();

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-white">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-red-600 to-blue-700 flex items-center justify-center font-black text-sm tracking-tighter">
              TKD
            </div>
            <div>
              <span className="font-bold tracking-tight text-white">
                TKD Arena
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/30 font-medium">
                Batch 1 • Buka 25 Des
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {session ? (
              <Link
                href={session.role === "KONTINGEN" ? "/dashboard" : "/admin"}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold transition"
              >
                Buka Dashboard
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white transition"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-sm font-semibold transition"
                >
                  Daftar Kontingen
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section (PBTI / Sporty Inspired) */}
      <main className="flex-1">
        <section className="relative overflow-hidden py-20 sm:py-28 border-b border-slate-800">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-red-900/30 via-slate-950 to-blue-950/30 pointer-events-none" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-700 text-xs font-medium text-slate-300 mb-6">
                <Trophy className="w-3.5 h-3.5 text-red-500" />
                Kyorugi • Poomsae Recognized • Poomsae Freestyle
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
                Sistem Pendaftaran & Manajemen Kejuaraan{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-blue-400">
                  Taekwondo Terpadu
                </span>
              </h1>
              <p className="mt-5 text-lg text-slate-300 leading-relaxed">
                Tanpa konfirmasi manual via WhatsApp satu per satu. Registrasi
                akun kontingen mandiri, validasi pembayaran terpusat, pencarian
                kelas instan, hingga jadwal timbang badan otomatis.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/register"
                  className="px-6 py-3.5 rounded-xl bg-red-600 hover:bg-red-500 font-semibold text-sm shadow-lg shadow-red-600/20 transition"
                >
                  Buat Akun Kontingen Sekarang
                </Link>
                <Link
                  href="/login"
                  className="px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 font-semibold text-sm text-slate-200 transition"
                >
                  Login Manajer / Panitia
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Step Flow */}
        <section className="py-16 max-w-6xl mx-auto px-4 sm:px-6">
          <h2 className="text-xl font-bold text-white mb-8">
            Alur Pendaftaran Kontingen
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-4">
                <Lock className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold text-red-400 uppercase tracking-wider">
                Tahap 1
              </div>
              <h3 className="font-bold text-base mt-1">
                Registrasi & Unlock Kontingen
              </h3>
              <p className="text-sm text-slate-400 mt-2">
                Buat akun dojang/kontingen dan unggah bukti biaya pendaftaran
                kontingen untuk membuka kunci input atlet.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-4">
                <Users className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                Tahap 2
              </div>
              <h3 className="font-bold text-base mt-1">
                Input Atlet & Upload Berkas
              </h3>
              <p className="text-sm text-slate-400 mt-2">
                Tambahkan biodata atlet beserta Pas Foto, Akta/KK, dan
                Sertifikat Geup/DAN secara terstruktur.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-4">
                <Search className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                Tahap 3
              </div>
              <h3 className="font-bold text-base mt-1">
                Smart Search Kelas & Checkout
              </h3>
              <p className="text-sm text-slate-400 mt-2">
                Ketik langsung seperti{" "}
                <code className="text-xs bg-slate-800 px-1.5 py-0.5 rounded text-emerald-300">
                  kyorugi prestasi cadet M-45
                </code>{" "}
                atau{" "}
                <code className="text-xs bg-slate-800 px-1.5 py-0.5 rounded text-emerald-300">
                  freestyle pair
                </code>
                , lalu checkout fleksibel per-batch.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4">
                <Scale className="w-5 h-5" />
              </div>
              <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                Tahap 4
              </div>
              <h3 className="font-bold text-base mt-1">
                Jadwal Timbang Badan Otomatis
              </h3>
              <p className="text-sm text-slate-400 mt-2">
                Daftar timbang badan tersusun otomatis sesuai sesi kelas.
                Perubahan data setelah terkunci dilayani via tiket revisi resmi.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-900 py-6 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-slate-400" />
            Sistem Manajemen Kejuaraan Taekwondo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Kyorugi • Poomsae Recognized • Freestyle
          </span>
        </div>
      </footer>
    </div>
  );
}
