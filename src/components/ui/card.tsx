import type { ReactNode } from "react";

type CardPadding = "none" | "sm" | "md" | "lg";

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: "",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-6",
};

export function Card({
  padding = "md",
  hoverable = false,
  className = "",
  children,
}: {
  padding?: CardPadding;
  hoverable?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`surface-card bg-[var(--color-surface)] rounded-lg border border-[var(--color-border)] ${
        hoverable
          ? "hover:border-[var(--color-accent)] transition-colors"
          : ""
      } ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}

export type BannerTone = "navy" | "info" | "success" | "warning" | "danger";

const BANNER_CLASSES: Record<BannerTone, string> = {
  navy: "bg-[var(--color-canvas)] border-[var(--color-border)] text-[var(--color-ink)]",
  info: "bg-blue-50 border-blue-200 text-blue-900",
  success: "bg-emerald-50 border-emerald-200 text-emerald-900",
  warning: "bg-amber-50 border-amber-200 text-amber-900",
  danger: "bg-red-50 border-red-200 text-red-800",
};

export function InfoBanner({
  tone = "navy",
  icon,
  title,
  role,
  className = "",
  children,
}: {
  tone?: BannerTone;
  icon?: ReactNode;
  title?: string;
  role?: "alert" | "status";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      className={`rounded-lg border px-4 py-3 text-xs leading-relaxed flex items-start gap-3 ${BANNER_CLASSES[tone]} ${className}`}
    >
      {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
