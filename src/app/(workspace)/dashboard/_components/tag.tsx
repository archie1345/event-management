import type { ReactNode } from "react";

/** Badge status padat sesuai desain portal kontingen. */
export function Tag({
  tone,
  href,
  children,
}: {
  tone: "ok" | "bad" | "wait" | "idle";
  href?: string;
  children: ReactNode;
}) {
  return href ? (
    <a
      className={`tag tag-${tone}`}
      href={href}
      target="_blank"
      rel="noreferrer"
      title="Buka berkas"
    >
      {children}
    </a>
  ) : (
    <span className={`tag tag-${tone}`}>{children}</span>
  );
}

export function FileTag({ fileKey }: { fileKey?: string | null }) {
  return fileKey ? (
    <Tag tone="ok" href={`/api/files/${fileKey}`}>
      file available
    </Tag>
  ) : (
    <Tag tone="bad">No available file</Tag>
  );
}

export function ReviewTag({ status }: { status: string }) {
  return status === "VERIFIED" ? (
    <Tag tone="ok">Diverifikasi</Tag>
  ) : status === "REJECTED" ? (
    <Tag tone="bad">Ditolak</Tag>
  ) : (
    <Tag tone="wait">Perlu Verifikasi</Tag>
  );
}
