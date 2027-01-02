"use client";

import { useLocale } from "@/components/ui/locale";
import Link from "next/link";
import { use, useActionState } from "react";

import { loginAction, type ActionState } from "@/actions/auth-actions";
import {
  AuthShell,
  Button,
  FormField,
  InfoBanner,
  Input,
} from "@/components/ui";

const initialState: ActionState = {};

export default function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { t } = useLocale();
  const { reset } = use(searchParams);
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState,
  );

  return (
    <AuthShell
      heroEyebrow={t("PORTAL KEJUARAAN", "EVENT PORTAL")}
      heroTitle={t("Satu tempat untuk tim Anda", "One place for your team")}
      heroDescription={t("Daftarkan atlet, kelola berkas dan pembayaran, lalu pantau jadwal timbang badan dan pertandingan.", "Register athletes, manage documents and payments, and track weigh-ins and matches.")}
      formTitle={t("Masuk ke Akun Kontingen", "Sign in to Joonbi")}
      formSubtitle={t("Gunakan username dan kata sandi manajer kontingen atau staf yang terdaftar.", "Use your team manager or staff username and password.")}
      footer={
        <>
          {t("Belum punya akun kontingen?", "Need a team account?")}{" "}
          <Link
            href="/register"
            className="font-semibold text-[#20324a] hover:text-[#395c8b] underline underline-offset-2"
          >
            {t("Daftar sekarang →", "Register now →")}
          </Link>
        </>
      }
    >
      {reset === "success" && <InfoBanner tone="success" role="status" className="mb-5">Kata sandi diperbarui. Silakan masuk.</InfoBanner>}
      {state.error && (
        <InfoBanner tone="danger" role="alert" className="mb-5 text-sm">
          {state.error}
        </InfoBanner>
      )}

      <form action={formAction} className="space-y-4">
        <FormField label="Username">
          <Input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            placeholder="manajer_dojang"
          />
        </FormField>

        <FormField label={t("Kata Sandi", "Password")}>
          <Input
            name="password"
            autoComplete="current-password"
            type="password"
            required
            placeholder="••••••••"
          />
        </FormField>

        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 !text-xs">
            <input
              type="checkbox"
              name="remember"
              defaultChecked
              className="!min-h-0 size-[18px] accent-[#20324a]"
            />{" "}
            {t("Ingat saya", "Remember me")}
          </label>
          <Link className="text-blue-700 underline-offset-2 hover:underline" href="/forgot-password">
            {t("Lupa kata sandi?", "Forgot password?")}
          </Link>
        </div>
        <Button type="submit" size="lg" fullWidth disabled={pending}>
          {pending ? t("Memproses…", "Signing in…") : t("Masuk Akun", "Sign in")}
        </Button>
      </form>
    </AuthShell>
  );
}
