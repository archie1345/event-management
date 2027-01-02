import { RecordTable } from "@/components/ui/record-table";
import type { ReactNode } from "react";

export function DataTable({
  headers,
  children,
}: {
  headers: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="table-wrap">
      <RecordTable>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </RecordTable>
    </div>
  );
}

export function EmptyState({
  message,
  className = "",
}: {
  message: string;
  className?: string;
}) {
  return <div className={`empty-state ${className}`}>{message}</div>;
}
