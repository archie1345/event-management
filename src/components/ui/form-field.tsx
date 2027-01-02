"use client";

import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { Search } from "lucide-react";

const FIELD_BASE =
  "w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 min-h-[40px] text-sm text-[var(--color-ink)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-[var(--color-accent)] transition-colors";

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  uppercaseLabel = false,
  className = "",
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  uppercaseLabel?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className={`block text-xs font-semibold text-[var(--color-ink)] mb-1.5 ${
          uppercaseLabel ? "uppercase tracking-wider" : ""
        }`}
      >
        {label}
        {required && <span className="text-red-700 ml-0.5">*</span>}
        {hint && (
          <span className="font-normal normal-case tracking-normal text-slate-600 ml-1">
            ({hint})
          </span>
        )}
      </label>
      {children}
    </div>
  );
}

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${FIELD_BASE} ${className}`} {...props} />;
}

export function Select({
  className = "",
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${FIELD_BASE} ${className}`} {...props}>
      {children}
    </select>
  );
}

export function Textarea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${FIELD_BASE} ${className}`} {...props} />;
}

export function SearchInput({
  className = "",
  wrapperClassName = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { wrapperClassName?: string }) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        className={`${FIELD_BASE} !pl-9 ${className}`}
        {...props}
      />
    </div>
  );
}
