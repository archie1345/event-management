"use client";

import { useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({
  label,
  title,
  children,
  closeOnSubmit = true,
  className = "primary",
}: {
  closeOnSubmit?: boolean;
  label: ReactNode;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => ref.current?.showModal()}
      >
        {label}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        className="workspace-dialog"
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
        onSubmit={() => closeOnSubmit && ref.current?.close()}
      >
        <div>
          <header className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
            <h2 className="text-base font-bold tracking-tight">{title}</h2>
            <button
              type="button"
              aria-label="Tutup"
              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              onClick={() => ref.current?.close()}
            >
              <X className="size-4" />
            </button>
          </header>
          <div className="p-5">{children}</div>
        </div>
      </dialog>
    </>
  );
}
