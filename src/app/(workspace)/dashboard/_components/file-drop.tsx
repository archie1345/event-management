"use client";

import { useRef, useState } from "react";
import { FileUp } from "lucide-react";

/** Kotak unggah: seret berkas ke sini atau klik untuk memilih. */
export function FileDrop({
  name,
  label,
  accept,
  hint,
  current,
}: {
  name: string;
  label: string;
  accept: string;
  hint: string;
  /** Kunci berkas yang sudah tersimpan. */
  current?: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState("");
  const [over, setOver] = useState(false);
  return (
    <div className="team-field">
      <span>
        {label}
        {current && (
          <a href={`/api/files/${current}`} target="_blank" rel="noreferrer">
            Lihat berkas
          </a>
        )}
      </span>
      <label
        className={`file-drop${over ? " is-over" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          const file = event.dataTransfer.files[0];
          if (!file || !input.current) return;
          const single = new DataTransfer();
          single.items.add(file);
          input.current.files = single.files;
          setPicked(file.name);
        }}
      >
        <FileUp aria-hidden="true" strokeWidth={1.5} />
        <input
          ref={input}
          className="sr-only"
          type="file"
          name={name}
          accept={accept}
          aria-label={label}
          onChange={(event) => setPicked(event.target.files?.[0]?.name ?? "")}
        />
        {picked ? (
          <strong>{picked}</strong>
        ) : (
          <span>
            {current ? "Ganti berkas: seret" : "Seret"} ke sini atau{" "}
            <u>pilih berkas</u>
          </span>
        )}
        <small>{hint}</small>
      </label>
    </div>
  );
}
