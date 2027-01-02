"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";

/** Pop-up portal kontingen. Dirender hanya saat dibuka oleh halamannya. */
export function TeamModal({
  title,
  onClose,
  form,
  submit,
  children,
}: {
  title: string;
  onClose: () => void;
  form?: {
    error?: string;
    pending: boolean;
    onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  };
  submit?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const body = (
    <div className="team-dialog-body">
      {children}
      {form?.error && !form.pending && (
        <p role="alert" className="alert-error">
          {form.error}
        </p>
      )}
    </div>
  );
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="workspace-dialog team-dialog"
      onCancel={(event) => {
        // Memilih berkas lalu membatalkannya juga memicu "cancel" dari input.
        if (event.target === event.currentTarget) {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label="Tutup" onClick={onClose}>
          <X aria-hidden="true" strokeWidth={1.5} />
        </button>
      </header>
      {form ? (
        <form onSubmit={form.onSubmit}>
          {body}
          <footer>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Batal
            </button>
            <button type="submit" disabled={form.pending}>
              {form.pending ? "Memproses…" : submit}
            </button>
          </footer>
        </form>
      ) : (
        <>
          {body}
          <footer>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Tutup
            </button>
          </footer>
        </>
      )}
    </dialog>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="team-field">
      <span>
        {label}
        {required && <b aria-hidden="true"> *</b>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
