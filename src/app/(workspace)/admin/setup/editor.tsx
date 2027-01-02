"use client";

import { useRef, useState } from "react";

export function DocumentInput({
  name,
  label,
  fileKey,
}: {
  name: string;
  label: string;
  fileKey: string | null;
}) {
  const [file, setFile] = useState("");
  return (
    <div className="grid gap-2">
      <div className="flex justify-between">
        <span>
          {label} <span className="text-red-600">*</span>
        </span>
        {fileKey && (
          <a
            className="underline"
            href={"/api/files/" + fileKey}
            target="_blank"
            rel="noreferrer"
          >
            Lihat berkas
          </a>
        )}
      </div>
      <label className="relative grid place-content-center justify-items-center gap-2 rounded-lg border border-dashed border-slate-600 min-h-24 focus-within:ring-2">
        <svg
          aria-hidden="true"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M5 17a4 4 0 0 1 0-8 7 7 0 0 1 14 0 4 4 0 0 1 0 8M12 22V9m-5 5 5-5 5 5" />
        </svg>
        <span className="break-all text-center">
          {file || (
            <>
              Seret berkas atau <u>pilih berkas</u>
            </>
          )}
        </span>
        <input
          className="absolute inset-0 !h-full w-full cursor-pointer opacity-0"
          aria-label={label}
          type="file"
          name={name}
          required={!fileKey}
          accept={
            name === "proposalKey"
              ? "application/pdf"
              : "image/jpeg,image/png,image/webp"
          }
          onChange={(e) => {
            const input = e.currentTarget,
              selected = input.files?.[0];
            input.setCustomValidity(
              selected && selected.size > 3 * 1024 * 1024
                ? "Ukuran maksimal 3 MB."
                : "",
            );
            input.reportValidity();
            setFile(selected?.name ?? "");
          }}
        />
      </label>
    </div>
  );
}

export function DescriptionEditor({ value }: { value: string }) {
  const editor = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="overflow-hidden rounded-lg bg-white shadow-lg">
      <div className="flex flex-wrap gap-2 bg-slate-100 p-2">
        {[
          ["Judul", "## "],
          ["Tebal", "**"],
          ["Miring", "_"],
          ["Daftar", "- "],
        ].map(([label, mark]) => (
          <button
            type="button"
            className="btn-secondary"
            key={label}
            onClick={() => {
              const area = editor.current!;
              const { selectionStart: start, selectionEnd: end } = area;
              const selected = area.value.slice(start, end) || "teks";
              area.setRangeText(
                mark + selected + (mark.endsWith(" ") ? "" : mark),
                start,
                end,
              );
              area.focus();
              area.setSelectionRange(
                start + mark.length,
                start + mark.length + selected.length,
              );
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <textarea
        ref={editor}
        name="description"
        aria-label="Deskripsi kegiatan"
        className="!min-h-96 w-full !border-0 !p-5"
        maxLength={20000}
        defaultValue={value}
        required
        placeholder="Tulis deskripsi kegiatan dengan format Markdown…"
      />
    </div>
  );
}
