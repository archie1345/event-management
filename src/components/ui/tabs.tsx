"use client";

import type { ReactNode } from "react";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  size = "md",
  fullWidthOnMobile = true,
  className = "",
}: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  fullWidthOnMobile?: boolean;
  className?: string;
}) {
  const isSmall = size === "sm";
  return (
    <div
      className={`${
        isSmall
          ? "inline-flex rounded-md bg-[var(--color-canvas)] p-1 border border-[var(--color-border)]"
          : "bg-[var(--color-canvas)] rounded-lg border border-[var(--color-border)] p-1 inline-flex flex-wrap gap-1"
      } ${fullWidthOnMobile && !isSmall ? "w-full sm:w-auto" : ""} ${className}`}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={`inline-flex items-center justify-center gap-1.5 font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isSmall
                ? "px-2.5 py-1 rounded text-xs"
                : `${fullWidthOnMobile ? "flex-1 sm:flex-none" : ""} px-3 py-2 rounded-md text-xs sm:text-sm`
            } ${
              active
                ? "bg-[var(--color-accent)] text-white"
                : "text-slate-700 hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)]"
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
