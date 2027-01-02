import { LocaleButton } from "./locale";
import { Wordmark } from "./wordmark";
import type { ReactNode } from "react";
import { Card } from "./card";

export function AuthShell({
  heroEyebrow,
  heroTitle,
  heroDescription,
  heroExtra,
  heroWidth = "lg:w-[43%]",
  formMaxWidth = "max-w-[460px]",
  formTitle,
  formSubtitle,
  children,
  footer,
}: {
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  heroExtra?: ReactNode;
  heroWidth?: string;
  formMaxWidth?: string;
  formTitle: string;
  formSubtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <div
        className={`${heroWidth} auth-intro text-white p-6 sm:p-12 lg:p-16 flex flex-col justify-end gap-4`}
      >
        <div className="mb-4 flex items-center justify-between gap-4 lg:mb-auto">
          <Wordmark />
          <LocaleButton />
        </div>
        <span className="text-xs font-semibold tracking-[.15em] text-blue-200">
          {heroEyebrow}
        </span>
        <h1 className="text-3xl lg:text-[clamp(32px,3vw,52px)] tracking-tight font-bold leading-tight">
          {heroTitle}
        </h1>
        <p className="text-slate-200">{heroDescription}</p>
        {heroExtra}
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-8 bg-[var(--color-canvas)]">
        <Card
          padding="none"
          className={`auth-card w-full p-6 sm:p-8 ${formMaxWidth}`}
        >
          <h2 className="text-2xl tracking-tight font-bold text-[var(--color-ink)]">
            {formTitle}
          </h2>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            {formSubtitle}
          </p>
          {children}
          <div className="mt-6 pt-4 border-t border-[var(--color-border)] text-center text-sm text-slate-600">
            {footer}
          </div>
        </Card>
      </div>
    </div>
  );
}
