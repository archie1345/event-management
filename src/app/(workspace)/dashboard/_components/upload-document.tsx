"use client";

import { useRef, useState } from "react";
import { uploadContingentDocumentAction } from "@/actions/contingent-actions";
import { useForm } from "./use-form";

/** Tombol "Unggah" satu langkah: pilih berkas lalu langsung terkirim. */
export function UploadDocument({
  kind,
  accept,
  title,
}: {
  kind: "statement" | "recommendation" | "logo";
  accept: string;
  title: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [done, setDone] = useState("");
  const { error, pending, onSubmit } = useForm(
    uploadContingentDocumentAction,
    (message) => {
      setDone(message);
      form.current?.reset();
    },
  );
  return (
    <form ref={form} onSubmit={onSubmit} className="doc-upload">
      <input type="hidden" name="kind" value={kind} />
      <input
        ref={input}
        className="sr-only"
        type="file"
        name="file"
        accept={accept}
        aria-label={`Berkas ${title}`}
        tabIndex={-1}
        onChange={(e) => {
          setDone("");
          if (e.target.files?.length) form.current?.requestSubmit();
        }}
      />
      <button
        type="button"
        className="btn-secondary"
        aria-label={`Unggah ${title}`}
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        {pending ? "Mengunggah…" : "Unggah"}
      </button>
      {error && !pending && (
        <p role="alert" className="doc-message is-error">
          {error}
        </p>
      )}
      {done && !pending && !error && (
        <p role="status" className="doc-message">
          {done}
        </p>
      )}
    </form>
  );
}
