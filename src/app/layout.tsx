import { LocaleProvider } from "@/components/ui/locale";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Joonbi | Sistem Manajemen Event Taekwondo",
  description:
    "Portal resmi pendaftaran kontingen, verifikasi berkas atlet, jadwal timbang badan otomatis, dan manajemen pertandingan Taekwondo.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={inter.variable}>
      <body
        className={`min-h-screen flex flex-col ${inter.className} bg-[var(--color-canvas)] text-[var(--color-ink)] antialiased`}
      >
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}
