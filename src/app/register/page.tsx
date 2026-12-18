"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  registerContingentAction,
  type ActionState,
} from "@/actions/auth-actions";

const initialState: ActionState = {};

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(
    registerContingentAction,
    initialState
  );

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 p-7 sm:p-8">
        <div className="flex items-center justify-between mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-900"
          >
            <span className="w-7 h-7 rounded-md bg-gradient-to-br from-red-600 to-blue-700 text-white flex items-center justify-center text-xs font-black">
              TKD
            </span>
            TKD Arena
          </Link>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
            Registrasi Kontingen
          </span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Daftar Akun Kontingen
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Setelah akun dibuat, unggah bukti biaya pendaftaran kontingen untuk
          membuka akses input atlet.
        </p>

        {state.error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {state.error}
          </div>
        )}

        <form action={formAction} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Nama Kontingen / Dojang / Klub
            </label>
            <input
              name="contingentName"
              type="text"
              required
              placeholder="Contoh: Garuda Taekwondo Club Surabaya"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Kota / Kabupaten
              </label>
              <input
                name="city"
                type="text"
                required
                placeholder="Surabaya"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Provinsi
              </label>
              <input
                name="province"
                type="text"
                required
                defaultValue="Jawa Timur"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Nama Manajer / Pelatih
              </label>
              <input
                name="managerName"
                type="text"
                required
                placeholder="Sabeum Budi"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                No. WhatsApp Aktif
              </label>
              <input
                name="managerWhatsapp"
                type="tel"
                required
                placeholder="081234567890"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Email Login
              </label>
              <input
                name="email"
                type="email"
                required
                placeholder="manajer@dojang.id"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                name="password"
                type="password"
                required
                minLength={6}
                placeholder="Minimal 6 karakter"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={pending}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-sm transition"
          >
            {pending
              ? "Mendaftarkan Kontingen..."
              : "Buat Akun & Lanjut Pembayaran Kontingen"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-red-600 hover:text-red-700"
          >
            Login di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
