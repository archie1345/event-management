"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  registerContingentAction,
  type ActionState,
} from "@/actions/auth-actions";
import {
  AuthShell,
  Button,
  FormField,
  InfoBanner,
  Input,
  Select,
} from "@/components/ui";

const initialState: ActionState = {};

const REGISTER_STEPS = [
  "Buat akun kontingen & data manajer/pelatih",
  "Unggah bukti pembayaran biaya pendaftaran kontingen",
  "Input data & berkas atlet lalu checkout kelas pertandingan",
] as const;

export default function RegisterForm({
  options,
  selected,
}: {
  options: { id: string; name: string }[];
  selected?: string;
}) {
  const [state, formAction, pending] = useActionState(
    registerContingentAction,
    initialState,
  );

  return (
    <AuthShell
      heroWidth="lg:w-[40%] xl:w-[38%]"
      formMaxWidth="max-w-xl"
      heroEyebrow="LANGKAH PENDAFTARAN"
      heroTitle="Mulai Daftarkan Tim Anda"
      heroDescription="Ikuti 3 langkah singkat untuk mengaktifkan akun kontingen dan mulai mendaftarkan atlet ke kelas pertandingan."
      heroExtra={
        <ol className="hidden sm:space-y-2.5 sm:block pt-2 text-xs text-blue-50">
          {REGISTER_STEPS.map((step) => (
            <li key={step} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <span>{step}</span>
            </li>
          ))}
        </ol>
      }
      formTitle="Buat Akun Kontingen Baru"
      formSubtitle="Setelah akun dibuat, unggah bukti biaya pendaftaran kontingen untuk membuka akses input atlet."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#20324a] hover:text-[#395c8b] underline underline-offset-2"
          >
            Login di sini
          </Link>
        </>
      }
    >
      {state.error && (
        <InfoBanner tone="danger" role="alert" className="mb-5 text-sm">
          {state.error}
        </InfoBanner>
      )}

      <form action={formAction} className="space-y-4">
        <FormField label="Pilih Event Kejuaraan" required>
          <Select name="eventId" required defaultValue={selected}>
            <option value="">Pilih event yang membuka pendaftaran</option>
            {options.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Nama Kontingen / Dojang / Klub">
          <Input
            name="contingentName"
            type="text"
            required
            placeholder="Contoh: Garuda Taekwondo Club Surabaya"
          />
        </FormField>

        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Kota / Kabupaten">
            <Input name="city" type="text" required placeholder="Surabaya" />
          </FormField>
          <FormField label="Provinsi">
            <Input
              name="province"
              type="text"
              required
              defaultValue="Jawa Timur"
            />
          </FormField>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          <FormField label="Nama Manajer / Pelatih">
            <Input
              name="managerName"
              type="text"
              required
              placeholder="Sabeum Budi"
            />
          </FormField>
          <FormField label="No. WhatsApp Aktif">
            <Input
              name="managerWhatsapp"
              type="tel"
              required
              placeholder="081234567890"
            />
          </FormField>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Username">
            <Input name="username" autoComplete="username" autoCapitalize="none" minLength={3} maxLength={64} required />
          </FormField>
          <FormField label="Kecamatan">
            <Input name="district" required />
          </FormField>
          <FormField label="Email Pemulihan (Opsional)">
            <Input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="manajer@dojang.id"
            />
          </FormField>
          <FormField label="Password">
            <Input
              name="password"
              autoComplete="new-password"
              type="password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
            />
          </FormField>
        </div>

        <Button type="submit" size="lg" fullWidth disabled={pending}>
          {pending
            ? "Mendaftarkan Kontingen..."
            : "Buat Akun & Lanjut Pembayaran"}
        </Button>
      </form>
    </AuthShell>
  );
}
