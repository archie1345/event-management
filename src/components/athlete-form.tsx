"use client";

import { useActionState, useState } from "react";
import { UserPlus } from "lucide-react";
import type { ActionState } from "@/actions/auth-actions";
import {
  createAthleteAction,
  updateAthleteDocumentsAction,
} from "@/actions/contingent-actions";
import { BELT_RANKS, detectAgeGroupLabel } from "@/lib/taekwondo";

const initialState: ActionState = {};

export function CreateAthleteForm() {
  const [state, formAction, pending] = useActionState(
    createAthleteAction,
    initialState
  );
  const [birthDate, setBirthDate] = useState("");

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
          <UserPlus className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Tambah Atlet Baru
          </h2>
          <p className="text-xs text-slate-500">
            Kategori usia terdeteksi otomatis berdasarkan tahun kelahiran.
          </p>
        </div>
      </div>

      {state.error && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          {state.success}
        </div>
      )}

      <form action={formAction} className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap Atlet (Sesuai Akta/Sertifikat)
            </label>
            <input
              name="fullName"
              type="text"
              required
              placeholder="Ahmad Rizky Pratama"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Jenis Kelamin
            </label>
            <select
              name="gender"
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              <option value="M">Putra (M)</option>
              <option value="F">Putri (F)</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tempat Lahir
            </label>
            <input
              name="birthPlace"
              type="text"
              required
              placeholder="Malang"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Lahir
            </label>
            <input
              name="birthDate"
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            {birthDate && (
              <span className="inline-block mt-1 text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                Deteksi: {detectAgeGroupLabel(birthDate)}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Berat Badan (kg)
            </label>
            <input
              name="weightKg"
              type="number"
              step="0.1"
              min="10"
              max="200"
              required
              placeholder="44.5"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tinggi Badan (cm)
            </label>
            <input
              name="heightCm"
              type="number"
              step="0.5"
              min="80"
              max="230"
              required
              placeholder="158"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4 items-end pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tingkatan Sabuk / Geup
            </label>
            <select
              name="beltRank"
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              {BELT_RANKS.map((rank) => (
                <option key={rank} value={rank}>
                  {rank}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pas Foto Atlet
            </label>
            <input
              name="photoFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Akta Lahir / KK / KTP
            </label>
            <input
              name="identityFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sertifikat Sabuk Terakhir
            </label>
            <input
              name="beltCertFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={pending}
            className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold transition"
          >
            {pending ? "Menyimpan Atlet..." : "Simpan Data Atlet"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function UpdateAthleteDocsInline({ athleteId }: { athleteId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    updateAthleteDocumentsAction,
    initialState
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-semibold text-blue-600 hover:text-blue-700"
      >
        Upload / Perbarui Berkas
      </button>
    );
  }

  return (
    <form
      action={formAction}
      className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
    >
      <input type="hidden" name="athleteId" value={athleteId} />
      {state.error && (
        <div className="text-[11px] text-red-600 font-medium">{state.error}</div>
      )}
      {state.success && (
        <div className="text-[11px] text-emerald-700 font-medium">
          {state.success}
        </div>
      )}
      <div className="grid sm:grid-cols-3 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600">
            Pas Foto
          </label>
          <input
            name="photoFile"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="w-full text-[11px]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600">
            Akta / KK
          </label>
          <input
            name="identityFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="w-full text-[11px]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600">
            Sertifikat Sabuk
          </label>
          <input
            name="beltCertFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="w-full text-[11px]"
          />
        </div>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={pending}
          className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
        >
          {pending ? "Mengunggah..." : "Simpan Berkas"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-2 py-1 text-xs text-slate-500 hover:text-slate-700"
        >
          Tutup
        </button>
      </div>
    </form>
  );
}
