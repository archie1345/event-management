"use client";

import { useActionState, useState } from "react";
import type { ActionState } from "@/actions/auth-actions";
import {
  createAthleteAction,
  updateAthleteDocumentsAction,
} from "@/actions/contingent-actions";
import {
  Button,
  FormField,
  InfoBanner,
  Input,
  Select,
} from "@/components/ui";
import { BELT_RANKS } from "@/lib/taekwondo";

const initialState: ActionState = {};

export function CreateAthleteForm() {
  const [state, formAction, pending] = useActionState(
    createAthleteAction,
    initialState,
  );

  return (
    <div className="space-y-4">
      {state.error && (
        <InfoBanner tone="danger" role="alert">
          {state.error}
        </InfoBanner>
      )}
      {state.success && (
        <InfoBanner tone="success" role="status">
          {state.success}
        </InfoBanner>
      )}

      <form action={formAction} className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <FormField
            label="Nama Lengkap Atlet (Sesuai Akta/Sertifikat)"
            required
            className="sm:col-span-2"
          >
            <Input
              name="fullName"
              type="text"
              required
              placeholder="Ahmad Rizky Pratama"
            />
          </FormField>

          <FormField label="Jenis Kelamin" required>
            <Select name="gender" required>
              <option value="M">Putra (M)</option>
              <option value="F">Putri (F)</option>
            </Select>
          </FormField>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <FormField label="Tempat Lahir" required>
            <Input name="birthPlace" type="text" required placeholder="Malang" />
          </FormField>

          <FormField label="Tanggal Lahir" required>
            <Input name="birthDate" type="date" required />
          </FormField>

          <FormField label="Berat Badan (kg)" required>
            <Input
              name="weightKg"
              type="number"
              step="0.1"
              min="10"
              max="200"
              required
              placeholder="44.5"
            />
          </FormField>

          <FormField label="Tinggi Badan (cm)" required>
            <Input
              name="heightCm"
              type="number"
              step="0.5"
              min="80"
              max="230"
              required
              placeholder="158"
            />
          </FormField>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-[var(--color-border)]">
          <FormField label="Tingkatan Sabuk / Geup" required>
            <Select name="beltRank" required>
              {BELT_RANKS.map((rank) => (
                <option key={rank} value={rank}>
                  {rank}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Pas Foto Atlet" hint="JPG/PNG/WebP">
            <Input
              name="photoFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
            />
          </FormField>

          <FormField label="Akta Lahir / KK / KTP" hint="JPG/PNG/PDF">
            <Input
              name="identityFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
            />
          </FormField>

          <FormField label="Sertifikat Sabuk Terakhir" hint="JPG/PNG/PDF">
            <Input
              name="beltCertFile"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
            />
          </FormField>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Menyimpan Atlet…" : "Simpan Data Atlet"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function UpdateAthleteDocsInline({ athleteId }: { athleteId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    updateAthleteDocumentsAction,
    initialState,
  );

  if (!open) {
    return (
      <Button size="xs" variant="secondary" onClick={() => setOpen(true)}>
        Unggah Berkas
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      className="p-3 rounded-lg bg-[var(--color-canvas)] border border-[var(--color-border)] space-y-2 min-w-[230px]"
    >
      <input type="hidden" name="athleteId" value={athleteId} />
      {state.error && (
        <p className="text-xs text-red-700 font-medium">{state.error}</p>
      )}
      {state.success && (
        <p className="text-xs text-emerald-800 font-medium">{state.success}</p>
      )}
      <div className="space-y-2 text-xs">
        <label className="block font-semibold">
          Pas Foto
          <input
            name="photoFile"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 block w-full text-xs"
          />
        </label>
        <label className="block font-semibold">
          Akta / KK
          <input
            name="identityFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="mt-1 block w-full text-xs"
          />
        </label>
        <label className="block font-semibold">
          Sertifikat Sabuk
          <input
            name="beltCertFile"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="mt-1 block w-full text-xs"
          />
        </label>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" size="xs" disabled={pending}>
          {pending ? "Mengunggah…" : "Simpan"}
        </Button>
        <Button
          type="button"
          size="xs"
          variant="secondary"
          onClick={() => setOpen(false)}
        >
          Tutup
        </Button>
      </div>
    </form>
  );
}
