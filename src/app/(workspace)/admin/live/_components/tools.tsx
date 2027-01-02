"use client";
import { authorizePrint } from "@/actions/live";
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
