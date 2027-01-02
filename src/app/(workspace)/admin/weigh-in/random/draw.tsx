"use client";

import { useState } from "react";
import { DataTable, PageHeader, EmptyState, Button } from "@/components/ui";

export type Candidate = {
  entry: string;
  athlete: string;
  name: string;
  team: string;
  code: string;
  maximum: number | null;
};

export function Draw({ candidates }: { candidates: Candidate[] }) {
  const [selected, setSelected] = useState<Candidate[]>([]);
  const [locked, setLocked] = useState(false);
  const [q, setQ] = useState("");
  function draw(form: FormData) {
    if (locked) return;
    const pool = candidates.slice();
    const count = Number(form.get("count"));
    for (let i = 0; i < count; i++) {
      const index = i + Math.floor(Math.random() * (pool.length - i));
      [pool[i], pool[index]] = [pool[index], pool[i]];
    }
    setSelected(pool.slice(0, count));
    setQ("");
  }
  const visible = selected.filter((a) =>
    [a.name, a.team, a.code].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="space-y-5">
      <PageHeader
        title="Random Weigh-In"
        description="Undi atlet Kyorugi yang lolos timbang. Daftar ini hanya berlaku selama halaman terbuka."
        actions={
          selected.length > 0 && (
            <div className="flex flex-wrap gap-2 print:hidden">
              <Button
                variant="secondary"
                disabled={locked}
                onClick={() => setLocked(true)}
              >
                {locked ? "Daftar Terkunci" : "Kunci Daftar"}
              </Button>
              <Button onClick={() => window.print()}>
                Cetak Daftar Panggilan
              </Button>
            </div>
          )
        }
      />
      <section className="panel space-y-4">
        {candidates.length ? (
          <form className="tools print:hidden" action={draw}>
            <label>
              Jumlah atlet (maks. {candidates.length})
              <input
                name="count"
                type="number"
                required
                min={1}
                defaultValue={1}
                max={candidates.length}
                disabled={locked}
              />
            </label>
            <button type="submit" disabled={locked}>
              Generate Undian Acak
            </button>
          </form>
        ) : (
          <EmptyState message="Belum ada atlet Kyorugi yang lolos timbang." />
        )}
        {!!selected.length && (
          <>
            <h2>Atlet Terpilih ({selected.length})</h2>
            <input
              className="print:hidden"
              type="search"
              aria-label="Cari atlet"
              placeholder="Cari atlet atau kelas…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <DataTable
              headers={["No", "Nama Atlet & Kontingen", "Kelas", "Batas +5%"]}
            >
              {visible.map((a) => (
                <tr key={a.entry + a.athlete}>
                  <td>{selected.indexOf(a) + 1}</td>
                  <td>
                    {a.name}
                    <small className="block muted">{a.team}</small>
                  </td>
                  <td>{a.code}</td>
                  <td>
                    {a.maximum ? (a.maximum * 1.05).toFixed(2) + " kg" : "—"}
                  </td>
                </tr>
              ))}
            </DataTable>
          </>
        )}
      </section>
    </div>
  );
}
