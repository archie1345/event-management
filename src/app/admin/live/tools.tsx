"use client";
import { authorizePrint } from "@/actions/live";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function ArenaRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 10000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
export function Print({ event, report }: { event: string; report: string }) {
  return (
    <button
      className="print:hidden"
      onClick={async () => {
        if (!confirm("Cetak hasil terbit yang ditampilkan?")) return;
        await authorizePrint(event, report);
        window.print();
      }}
    >
      Cetak / PDF
    </button>
  );
}
