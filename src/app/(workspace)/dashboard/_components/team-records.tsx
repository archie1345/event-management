"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { EmptyState } from "@/components/ui";

export type TeamColumn<T> = {
  label: string;
  sort?: (row: T) => string;
  cell: (row: T) => ReactNode;
};

export type TeamFilter<T> = {
  label: string;
  options: readonly (readonly [value: string, label: string])[];
  match: (row: T, value: string) => boolean;
};

const order = new Intl.Collator("id", { numeric: true, sensitivity: "base" });

/**
 * Daftar portal kontingen: tabel di desktop, kartu di tablet dan HP.
 * Pencarian, filter, urutan, dan halaman berlaku untuk seluruh data.
 */
export function TeamRecords<T>({
  rows,
  rowKey,
  columns,
  search,
  filters = [],
  initialQuery = "",
  empty,
  selection,
}: {
  rows: T[];
  rowKey: (row: T) => string;
  columns: TeamColumn<T>[];
  search: (row: T) => string;
  filters?: TeamFilter<T>[];
  initialQuery?: string;
  empty: string;
  selection: {
    selected: ReadonlySet<string>;
    onChange: (next: Set<string>) => void;
    /** Kunci yang dipilih; null berarti baris tidak bisa dipilih. */
    keyOf: (row: T) => string | null;
    label: (row: T) => string;
    /** Kotak pilihan baru tampil setelah "Pilih Semua" ditekan. */
    quiet?: boolean;
  };
}) {
  const [query, setQuery] = useState(initialQuery);
  const [chosen, setChosen] = useState<string[]>(filters.map(() => ""));
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<{ column: number; down: boolean } | null>(
    null,
  );
  const [perPage, setPerPage] = useState(10);
  const [wantedPage, setPage] = useState(1);
  const filterId = useId();

  const visible = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = rows.filter((row) => {
      const text = search(row).toLowerCase();
      return (
        words.every((word) => text.includes(word)) &&
        filters.every((f, i) => !chosen[i] || f.match(row, chosen[i]))
      );
    });
    const by = sort && columns[sort.column].sort;
    if (by)
      found.sort(
        (a, b) => order.compare(by(a), by(b)) * (sort.down ? -1 : 1),
      );
    return found;
  }, [rows, query, chosen, sort, columns, filters, search]);

  const pages = Math.max(1, Math.ceil(visible.length / perPage));
  const page = Math.min(wantedPage, pages);
  const shown = visible.slice((page - 1) * perPage, page * perPage);
  const numbers = Array.from({ length: pages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === pages || Math.abs(n - page) <= 1,
  );

  const { selected, onChange, keyOf } = selection;
  const selectable = Array.from(
    new Set(visible.map(keyOf).filter((key): key is string => !!key)),
  );
  const all =
    selectable.length > 0 && selectable.every((key) => selected.has(key));
  const boxes = !selection.quiet || selected.size > 0;
  const active = chosen.some(Boolean);

  function toggle(key: string) {
    const next = new Set(selected);
    if (!next.delete(key)) next.add(key);
    onChange(next);
  }

  return (
    <section className="team-card team-records">
      <div className="team-toolbar">
        <label className="team-search">
          <img alt="" width={16} height={16} src="/joonbi/IconL.svg" />
          <input
            type="search"
            value={query}
            aria-label="Cari data"
            placeholder="Cari data disini..."
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <div className="team-tools">
          {filters.length > 0 && (
            <button
              type="button"
              className={`team-filter${active ? " is-active" : ""}`}
              aria-label="Filter"
              aria-expanded={showFilters}
              aria-controls={filterId}
              onClick={() => setShowFilters(!showFilters)}
            >
              <img alt="" width={16} height={16} src="/joonbi/sliders.svg" />
            </button>
          )}
          <button
            type="button"
            className="team-select-all"
            disabled={!selectable.length}
            onClick={() => onChange(all ? new Set() : new Set(selectable))}
          >
            {all ? "Batal Pilih" : "Pilih Semua"}
          </button>
        </div>
      </div>

      {showFilters && (
        <div id={filterId} className="team-filters">
          {filters.map((filter, i) => (
            <label key={filter.label} className="form-field">
              {filter.label}
              <select
                value={chosen[i]}
                onChange={(e) => {
                  setChosen(chosen.map((v, n) => (n === i ? e.target.value : v)));
                  setPage(1);
                }}
              >
                <option value="">Semua</option>
                {filter.options.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {active && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setChosen(filters.map(() => ""))}
            >
              Hapus Filter
            </button>
          )}
        </div>
      )}

      {shown.length === 0 ? (
        <EmptyState
          message={
            rows.length ? "Tidak ada data yang sesuai dengan pencarian." : empty
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="records">
            <thead>
              <tr>
                {boxes && (
                  <th className="team-check">
                    <span className="sr-only">Pilih</span>
                  </th>
                )}
                {columns.map((column, i) =>
                  column.sort ? (
                    <th
                      key={column.label}
                      className="th-sortable"
                      aria-sort={
                        sort?.column === i
                          ? sort.down
                            ? "descending"
                            : "ascending"
                          : "none"
                      }
                    >
                      <button
                        type="button"
                        className="th-sort-btn"
                        onClick={() =>
                          setSort(
                            sort?.column !== i
                              ? { column: i, down: false }
                              : sort.down
                                ? null
                                : { column: i, down: true },
                          )
                        }
                      >
                        <span className="th-sort-label">{column.label}</span>
                        <span className="th-sort-carets" aria-hidden="true">
                          {[false, true].map((down) => (
                            <svg
                              key={String(down)}
                              width="10"
                              height="6"
                              viewBox="0 0 10 6"
                              className={
                                sort?.column === i && sort.down === down
                                  ? "caret-active"
                                  : "caret-idle"
                              }
                            >
                              <path
                                d={
                                  down
                                    ? "M5 5.5L0.8 0.5H9.2L5 5.5Z"
                                    : "M5 0.5L9.2 5.5H0.8L5 0.5Z"
                                }
                                fill="currentColor"
                              />
                            </svg>
                          ))}
                        </span>
                      </button>
                    </th>
                  ) : (
                    <th key={column.label}>{column.label}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const key = keyOf(row);
                return (
                  <tr key={rowKey(row)}>
                    {boxes && (
                      <td className="team-check">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${selection.label(row)}`}
                          disabled={!key}
                          checked={!!key && selected.has(key)}
                          onChange={() => key && toggle(key)}
                        />
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.label} data-label={column.label}>
                        <div>{column.cell(row)}</div>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {visible.length > 0 && (
        <nav className="team-pager" aria-label="Navigasi halaman">
          <div>
            <span>Item per page</span>
            <label>
              <select
                aria-label="Jumlah item per halaman"
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
              >
                {[10, 20, 50].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" />
            </label>
            <span>of {visible.length}</span>
          </div>
          <div>
            <button
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              <img alt="" width={16} height={16} src="/joonbi/chevron-left.svg" />
            </button>
            {numbers.map((n, i) => (
              <span key={n} className="contents">
                {i > 0 && n - numbers[i - 1] > 1 && <span>…</span>}
                <button
                  type="button"
                  aria-label={`Halaman ${n}`}
                  aria-current={n === page ? "page" : undefined}
                  onClick={() => setPage(n)}
                >
                  {n}
                </button>
              </span>
            ))}
            <button
              type="button"
              aria-label="Halaman berikutnya"
              disabled={page === pages}
              onClick={() => setPage(page + 1)}
            >
              <img
                alt=""
                width={16}
                height={16}
                src="/joonbi/chevron-right.svg"
              />
            </button>
          </div>
        </nav>
      )}
    </section>
  );
}
