"use client";

import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "success"
  | "danger"
  | "ghost";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--color-accent)] hover:opacity-90 text-white border border-transparent",
  secondary:
    "bg-[var(--color-surface)] hover:bg-[var(--color-canvas)] text-[var(--color-ink)] border border-[var(--color-border)]",
  success:
    "bg-emerald-700 hover:bg-emerald-800 text-white border border-transparent",
  danger:
    "bg-red-700 hover:bg-red-800 text-white border border-transparent",
  ghost:
    "bg-transparent hover:bg-[var(--color-canvas)] text-[var(--color-ink)] border border-transparent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "px-2.5 h-8 text-xs rounded-md gap-1.5",
  sm: "px-3 h-9 text-xs rounded-md gap-1.5",
  md: "px-4 h-10 text-sm rounded-lg gap-2",
  lg: "px-5 h-11 text-sm rounded-lg gap-2",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  type = "button",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-1 disabled:opacity-55 disabled:pointer-events-none disabled:cursor-not-allowed cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
