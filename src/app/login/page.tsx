"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type ActionState } from "@/actions/auth-actions";

const initialState: ActionState = {};

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState
  );

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-7 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-slate-900"
          >
            <span className="w-7 h-7 rounded-md bg-gradient-to-br from-red-600 to-blue-700 text-white flex items-center justify-center text-xs font-black">
              TKD
            </span>
            TKD Arena
          </Link>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            Login Portal
          </span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900">Masuk ke Akun</h1>
        <p className="text-sm text-slate-500 mt-1">
          Masuk sebagai Manajer Kontingen atau Panitia Kejuaraan.
        </p>

        {state.error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {state.error}
          </div>
        )}

        <form action={formAction} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email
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
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <button
            type="submit"
            disabled={pending}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-sm transition"
          >
            {pending ? "Memproses..." : "Masuk Sekarang"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Belum punya akun kontingen?{" "}
          <Link
            href="/register"
            className="font-semibold text-red-600 hover:text-red-700"
          >
            Daftar Kontingen Baru
          </Link>
        </p>
      </div>
    </div>
  );
}
