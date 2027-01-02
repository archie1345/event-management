"use client";

import { useEffect, useState } from "react";
import type { Region } from "@/lib/regions";

function RegionSelect({
  name,
  label,
  value,
  parent,
  disabled,
  required,
  select,
}: {
  name: string;
  label: string;
  value: string;
  parent: string;
  disabled?: boolean;
  required?: boolean;
  select: (code: string) => void;
}) {
  const [options, setOptions] = useState<Region[]>([]);
  const [state, setState] = useState<"loading" | "error" | "ready">("loading");

  useEffect(() => {
    if (disabled) return;
    const controller = new AbortController();
    setState("loading");
    fetch(`/api/regions?parent=${encodeURIComponent(parent)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setOptions(await response.json());
        setState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [disabled, parent]);

  return (
    <label className="form-field">
      {label}
      <select
        name={name}
        value={value}
        disabled={disabled}
        required={required}
        aria-busy={state === "loading" && !disabled}
        onChange={(event) => select(event.target.value)}
      >
        <option value="">
          {disabled
            ? "Pilih wilayah sebelumnya"
            : state === "loading"
              ? "Memuat wilayah…"
              : `Pilih ${label}`}
        </option>
        {value && !options.some((option) => option.code === value) && (
          <option value={value}>{value}</option>
        )}
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </select>
      {!disabled && state === "error" && (
        <small role="alert">
          Daftar wilayah gagal dimuat. Muat ulang untuk mencoba lagi.
        </small>
      )}
    </label>
  );
}

export function VenueRegion({
  initial,
  required,
}: {
  initial: { provinceCode: string; cityCode: string; districtCode: string };
  required: boolean;
}) {
  const [region, setRegion] = useState(initial);
  return (
    <>
      <RegionSelect
        label="Provinsi"
        name="provinceCode"
        value={region.provinceCode}
        parent=""
        required={required}
        select={(provinceCode) =>
          setRegion({ provinceCode, cityCode: "", districtCode: "" })
        }
      />
      <RegionSelect
        key={region.provinceCode}
        label="Kota / Kabupaten"
        name="cityCode"
        value={region.cityCode}
        parent={region.provinceCode}
        disabled={!region.provinceCode}
        required={required || !!region.provinceCode}
        select={(cityCode) =>
          setRegion({ ...region, cityCode, districtCode: "" })
        }
      />
      <RegionSelect
        key={region.cityCode}
        label="Kecamatan"
        name="districtCode"
        value={region.districtCode}
        parent={region.cityCode}
        disabled={!region.cityCode}
        required={required || !!region.cityCode}
        select={(districtCode) => setRegion({ ...region, districtCode })}
      />
    </>
  );
}
