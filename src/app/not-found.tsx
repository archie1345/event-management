import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--color-canvas)]">
      <div className="w-full max-w-md rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-4">
        <Wordmark />
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            404 · HALAMAN TIDAK DITEMUKAN
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)]">
            Halaman tidak tersedia
          </h1>
          <p className="text-sm text-slate-600">
            Tautan yang Anda buka mungkin telah berpindah atau tidak valid.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center px-4 h-10 rounded-lg bg-[var(--color-accent)] text-white text-sm font-semibold"
          >
            Ke Beranda
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-4 h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] text-sm font-semibold"
          >
            Masuk Akun
          </Link>
        </div>
      </div>
    </div>
  );
}
