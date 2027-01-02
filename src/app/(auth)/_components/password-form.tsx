"use client";

import { useLocale } from "@/components/ui/locale";
import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordReset,
  resetPassword,
} from "@/actions/password-actions";
import {
  AuthShell,
  Button,
  FormField,
  InfoBanner,
  Input,
} from "@/components/ui";

export function PasswordForm({ token }: { token?: string }) {
  const { t } = useLocale();
  const [state, action, pending] = useActionState(
    token ? resetPassword : requestPasswordReset,
    {},
  );
  return (
    <AuthShell
      heroEyebrow={t("PORTAL KEJUARAAN", "EVENT PORTAL")}
      heroTitle={t("Satu tempat untuk tim Anda", "One place for your team")}
      heroDescription={t(
        "Kelola pendaftaran dan pertandingan kontingen dalam satu portal.",
        "Manage team registration and matches in one place.",
      )}
      formTitle={
        token
          ? t("Atur Ulang Kata Sandi", "Reset Password")
          : t("Lupa Kata Sandi?", "Forgot Password?")
      }
      formSubtitle={
        token
          ? t("Gunakan minimal 8 karakter.", "Use at least 8 characters.")
          : t(
              "Masukkan email pemulihan yang terdaftar pada akun Anda.",
              "Enter the recovery email on your account.",
            )
      }
      footer={
        <Link
          href="/login"
          className="font-semibold underline underline-offset-2"
        >
          Kembali ke halaman masuk
        </Link>
      }
    >
      {state.error && (
        <InfoBanner tone="danger" role="alert" className="mb-4">
          {state.error}
        </InfoBanner>
      )}
      {state.success && (
        <InfoBanner tone="success" role="status" className="mb-4">
          {state.success}
        </InfoBanner>
      )}
      <form action={action} className="space-y-4">
        {token ? (
          <>
            <input type="hidden" name="token" value={token} />
            <FormField label={t("Kata Sandi Baru", "New Password")}>
              <Input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </FormField>
            <FormField label={t("Konfirmasi Kata Sandi", "Confirm Password")}>
              <Input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </FormField>
          </>
        ) : (
          <FormField label={t("Email Pemulihan", "Recovery Email")}>
            <Input name="email" type="email" autoComplete="email" required />
          </FormField>
        )}
        <Button type="submit" fullWidth disabled={pending}>
          {pending
            ? t("Memproses…", "Working…")
            : token
              ? t("Simpan Kata Sandi", "Save Password")
              : t("Kirim Tautan Pemulihan", "Send Recovery Link")}
        </Button>
      </form>
    </AuthShell>
  );
}
