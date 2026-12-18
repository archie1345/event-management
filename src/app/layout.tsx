import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Taekwondo Championship Portal | Sistem Pendaftaran & Pertandingan",
  description:
    "Portal resmi pendaftaran kontingen, verifikasi atlet, jadwal timbang badan otomatis, dan manajemen pertandingan Taekwondo.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
