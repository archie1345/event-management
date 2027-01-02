"use client";

import { useId, useState } from "react";
import {
  checkClassEligibility,
  formatRupiah,
  matchCompetitionClassQuery,
  type AthleteSummaryDTO,
  type CompetitionClassDTO,
} from "@/lib/taekwondo";

/** Smart Search Kelas: ketik kata kunci lalu pilih dari daftar. */
export function ClassPicker({
  name,
  label,
  classes,
  athletes,
  value,
  onChange,
  required,
  hint,
}: {
  name: string;
  label: string;
  classes: CompetitionClassDTO[];
  athletes: AthleteSummaryDTO[];
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  hint?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const selected = classes.find((cls) => cls.id === value);
  const options = classes
    .map((cls) => ({ cls, ...checkClassEligibility(cls, athletes) }))
    .filter(
      ({ cls, eligible }) => eligible && matchCompetitionClassQuery(cls, query),
    )
    // Kelas yang sesuai berat badan tampil lebih dulu.
    .sort((a, b) => Number(b.weightMatch) - Number(a.weightMatch));

  return (
    <div className="team-field">
      <label htmlFor={id}>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </label>
      <input type="hidden" name={name} value={value} />
      {selected ? (
        <div className="class-chosen">
          <span>{selected.searchLabel}</span>
          <button type="button" id={id} onClick={() => onChange("")}>
            Ganti
          </button>
        </div>
      ) : (
        <>
          <input
            id={id}
            type="text"
            autoComplete="off"
            value={query}
            placeholder="Contoh: kyorugi prestasi cadet M-45"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (query && options[0]) onChange(options[0].cls.id);
            }}
          />
          <div className="class-options">
            {options.slice(0, 20).map(({ cls, weightMatch }) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => onChange(cls.id)}
              >
                <span>
                  {cls.searchLabel}
                  {!weightMatch && athletes[0].weightKg > 0 && (
                    <small> · di luar berat atlet</small>
                  )}
                </span>
                <b>{formatRupiah(cls.feeAmount)}</b>
              </button>
            ))}
            {!options.length && <p>Tidak ada kelas yang sesuai.</p>}
            {options.length > 20 && (
              <p>{options.length - 20} kelas lain. Ketik lebih spesifik.</p>
            )}
          </div>
        </>
      )}
      {hint && <small>{hint}</small>}
    </div>
  );
}
