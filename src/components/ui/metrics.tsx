import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export function Metrics({
  items,
}: {
  items: [string, string | number, string, string, LucideIcon][];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {items.map(([label, count, detail, href, Icon]) => (
        <Link className="panel metric" key={label} href={href}>
          <span>{label}</span>
          <i>
            <Icon aria-hidden="true" strokeWidth={1.75} />
          </i>
          <b className="tabular-nums">{count}</b>
          <small>{detail}</small>
        </Link>
      ))}
    </div>
  );
}
