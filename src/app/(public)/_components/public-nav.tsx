"use client";

import { Copy } from "@/components/ui/locale";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";

export function PublicNav() {
  const schedule = useSelectedLayoutSegment() === "jadwal";
  return (
    <nav className="order-last flex w-full flex-wrap gap-x-5 gap-y-2 text-xs font-medium sm:order-none sm:w-auto sm:text-sm">
      <Link href="/#kejuaraan"><Copy id="Kejuaraan" en="Events" /></Link>
      {schedule ? (
        <Link href="/jadwal" className="text-blue-600 underline">
          <Copy id="Urutan Pertandingan" en="Match Schedule" />
        </Link>
      ) : (
        <Link href="/#panduan"><Copy id="Cara Daftar" en="How to Register" /></Link>
      )}
      <Link href="/#faq">FAQ</Link>
    </nav>
  );
}
