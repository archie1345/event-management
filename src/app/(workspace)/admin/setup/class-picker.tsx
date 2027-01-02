"use client";

import { useState } from "react";
import Link from "next/link";
import { DataTable } from "@/components/ui";

export type PickerRow = {
  id: string;
  code: string;
  name: string;
  fee: number;
  selected: boolean;
  assigned: boolean;
};

export function ClassPicker({
  rows,
  eventId,
  locked,
  editablePrices,
  action,
}: {
  rows: PickerRow[];
  eventId: string;
  locked: boolean;
  editablePrices: boolean;
  action: (ready: boolean, form: FormData) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(
    () => new Set(rows.filter((row) => row.selected).map((row) => row.id)),
  );
  const [prices, setPrices] = useState<Record<string, string>>({});
  const matches = rows.filter(({ name, code }) =>
    (code + " " + name).toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <form action={action.bind(null, true)} className="panel space-y-4">
      <input type="hidden" name="id" value={eventId} />
      <input
        type="hidden"
        name="selection"
        value={JSON.stringify({ selected: [...selected], prices })}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Cari kelas"
          placeholder="Cari kode atau nama kelas…"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
          }}
        />
        <span className="muted">{selected.size} kelas dipilih</span>
      </div>
      <DataTable headers={["Pilih", "Kode", "Kelas", "Harga (Rp)"]}>
        {matches.slice(page * 20, page * 20 + 20).map((row) => (
          <tr key={row.id}>
            <td>
              <input
                type="checkbox"
                aria-label={`Pilih ${row.code}`}
                checked={selected.has(row.id)}
                disabled={row.assigned}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((previous) => {
                    const next = new Set(previous);
                    if (checked) next.add(row.id);
                    else next.delete(row.id);
                    return next;
                  });
                }}
              />
            </td>
            <td>{row.code}</td>
            <td>{row.name}</td>
            <td>
              {editablePrices ? (
                <input
                  type="number"
                  min={0}
                  max={2147483647}
                  step={1}
                  aria-label={`Harga ${row.code}`}
                  value={prices[row.id] ?? row.fee}
                  disabled={!selected.has(row.id)}
                  onChange={(event) =>
                    setPrices({ ...prices, [row.id]: event.target.value })
                  }
                  required
                />
              ) : (
                row.fee.toLocaleString("id-ID")
              )}
            </td>
          </tr>
        ))}
      </DataTable>
      {!matches.length && <p className="muted">Kelas tidak ditemukan.</p>}
      <div className="pager-bar">
        <span>{matches.length} kelas</span>
        <button
          type="button"
          className="btn-secondary"
          disabled={page === 0}
          onClick={() => setPage(page - 1)}
        >
          Sebelumnya
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={(page + 1) * 20 >= matches.length}
          onClick={() => setPage(page + 1)}
        >
          Berikutnya
        </button>
      </div>
      {locked && (
        <label className="form-field">
          Alasan Override Admin
          <input name="reason" required />
        </label>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          className="btn-secondary mr-auto"
          href={`/admin/setup?event=${eventId}&view=description`}
        >
          ← Sebelumnya
        </Link>
        <button
          type="submit"
          className="btn-secondary"
          formAction={action.bind(null, false)}
        >
          Simpan Draf
        </button>
        <button type="submit" className="primary">
          Simpan
        </button>
      </div>
    </form>
  );
}
