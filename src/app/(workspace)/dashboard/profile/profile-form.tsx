"use client";

import { Button, Card, InfoBanner } from "@/components/ui";
import type { contingentProfiles } from "@/db";
import { useForm } from "../_components/use-form";
import { saveProfile } from "./actions";

const fields = [
  ["name", "Nama Kontingen"],
  ["province", "Provinsi"],
  ["city", "Kota / Kabupaten"],
  ["district", "Kecamatan"],
  ["contactPerson", "Contact Person"],
  ["contactWhatsapp", "No. WhatsApp Contact Person", "tel"],
  ["contactEmail", "Email Kontak (Opsional)", "email"],
] as const;

type Profile = Pick<
  typeof contingentProfiles.$inferSelect,
  (typeof fields)[number][0] | "address" | "logoKey"
>;

export function ProfileForm({ profile }: { profile: Partial<Profile> }) {
  const { state, pending, onSubmit } = useForm(saveProfile);
  return (
    <Card>
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-3 sm:col-span-2">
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
          {profile.logoKey && (
            <img
              className="size-20 rounded-xl border object-contain"
              src={`/api/files/${profile.logoKey}`}
              alt="Logo kontingen"
            />
          )}
          <label className="form-field">
            Logo Kontingen
            <input
              type="file"
              name="logo"
              accept="image/png,image/jpeg,image/svg+xml"
            />
            <small>PNG, JPG, atau SVG. Maksimal 2 MB.</small>
          </label>
        </div>
        {fields.map(([key, label, type]) => (
          <label className="form-field" key={key}>
            {label}
            <input
              name={key}
              type={type ?? "text"}
              defaultValue={profile[key] ?? ""}
              required={key !== "contactEmail"}
              maxLength={200}
            />
          </label>
        ))}
        <label className="form-field sm:col-span-2">
          Alamat
          <textarea
            name="address"
            rows={3}
            maxLength={1000}
            defaultValue={profile.address}
          />
        </label>
        <Button
          type="submit"
          disabled={pending}
          className="sm:justify-self-start"
        >
          {pending ? "Menyimpan…" : "Simpan Profil"}
        </Button>
      </form>
    </Card>
  );
}
