import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "navy"
  | "success"
  | "successSolid"
  | "warning"
  | "danger"
  | "info"
  | "chong"
  | "hong"
  | "locked";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-[var(--color-canvas)] text-[var(--color-ink)] border border-[var(--color-border)]",
  navy: "bg-[#edf3fa] text-[var(--color-accent)] border border-[#cad9eb]",
  success: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  successSolid: "bg-emerald-700 text-white border border-transparent",
  warning: "bg-amber-50 text-amber-900 border border-amber-200",
  danger: "bg-red-50 text-red-800 border border-red-200",
  info: "bg-blue-50 text-blue-800 border border-blue-200",
  chong:
    "bg-blue-700 text-white rounded text-xs font-semibold px-1.5 py-0.5",
  hong:
    "bg-red-700 text-white rounded text-xs font-semibold px-1.5 py-0.5",
  locked:
    "bg-[var(--color-canvas)] text-slate-600 border border-[var(--color-border)] rounded-md px-2 py-1",
};

export function Badge({
  variant = "neutral",
  className = "",
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}) {
  const isCompact = variant === "chong" || variant === "hong";
  const base = isCompact
    ? "inline-flex items-center gap-1 whitespace-nowrap shrink-0"
    : "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0";
  return (
    <span className={`${base} ${VARIANT_CLASSES[variant]} ${className}`}>
      {children}
    </span>
  );
}
