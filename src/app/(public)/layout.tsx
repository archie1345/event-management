import { Copy, LocaleButton } from "@/components/ui/locale";
import { Wordmark } from "@/components/ui/wordmark";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import "./public.css";
import { PublicNav } from "./_components/public-nav";
export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  const brand = <Wordmark />;
  const nav = <PublicNav />;
  return (
    <div className="public-site">
      <header className="wrap flex flex-wrap items-center justify-between gap-3 py-4">
        {brand}
        {nav}
        <div className="flex items-center gap-2">
        <LocaleButton />
        {session ? (
          <div className="flex items-center gap-2">
            <Link
              className="cta"
              href={session.role === "KONTINGEN" ? "/dashboard" : "/admin"}
            >
              Dashboard
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link className="cta secondary" href="/login">
              <Copy id="Masuk" en="Sign in" />
            </Link>
            <Link className="cta" href="/register">
              <Copy id="Buat Akun" en="Create account" />
            </Link>
          </div>
        )}
      </div>
      </header>
      <main>{children}</main>
      <footer className="bg-[var(--color-accent)] py-8 text-white">
        <div className="wrap">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {brand}
            <div className="flex flex-wrap items-center gap-5 text-sm">
              {nav}
              <Link href="/login"><Copy id="Masuk" en="Sign in" /></Link>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-white/20 pt-4 text-xs text-white/80">
            <span>Joonbi</span>
            <span><Copy id="Platform Manajemen Kejuaraan Taekwondo" en="Taekwondo Event Management" /></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
