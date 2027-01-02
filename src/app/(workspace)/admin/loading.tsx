export default function Loading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-label="Memuat halaman">
      {/* Matches PageHeader height (56px) */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 min-h-[56px]">
        <div className="space-y-2">
          <div className="h-7 w-52 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded bg-slate-200/80" />
        </div>
        <div className="h-10 w-36 animate-pulse rounded-md bg-slate-200" />
      </div>

      {/* Matches 4-column Metrics grid (108px min-height per card) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="panel min-h-[108px] flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
              <div className="size-9 shrink-0 animate-pulse rounded-md bg-slate-200" />
            </div>
            <div className="h-7 w-16 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-28 animate-pulse rounded bg-slate-200/80" />
          </div>
        ))}
      </div>

      {/* Matches main DataTable panel (toolbar + 5 × 52px rows) */}
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-10 flex-1 min-w-[200px] max-w-[380px] animate-pulse rounded-md bg-slate-200" />
          <div className="h-10 w-36 animate-pulse rounded-md bg-slate-200" />
          <div className="h-10 w-24 animate-pulse rounded-md bg-slate-200" />
        </div>
        <div className="rounded-lg border border-[var(--color-border)] overflow-hidden">
          <div className="h-[42px] bg-[var(--color-canvas)] border-b border-[var(--color-border)]" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-[52px] px-4 flex items-center justify-between gap-4 border-b last:border-b-0 border-[var(--color-border)]"
            >
              <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-28 animate-pulse rounded bg-slate-200/80 hidden sm:block" />
              <div className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
