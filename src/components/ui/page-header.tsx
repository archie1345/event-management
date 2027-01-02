import type { ReactNode } from "react";

export function PageHeader({
  overline,
  title,
  description,
  actions,
}: {
  overline?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div className="min-w-0">
        {overline && (
          <p className="text-xs font-semibold uppercase tracking-wider muted">
            {overline}
          </p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-inherit mt-0.5 leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm muted mt-1 max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
