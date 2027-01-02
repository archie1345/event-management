"use client";

import type { ReactNode } from "react";
import { Copy, FilePlus2 } from "lucide-react";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card } from "./card";

export function TemplateGalleryCard({
  title,
  description,
  status,
  tags,
  thumbnail,
  onEdit,
  onDuplicate,
}: {
  title: string;
  description: string;
  status: "Set" | "Draft";
  tags: readonly string[];
  thumbnail: ReactNode;
  onEdit: () => void;
  onDuplicate: () => void;
}) {
  return (
    <Card hoverable className="flex flex-col lg:flex-row gap-4">
      <div className="w-full lg:w-44 h-40 lg:h-52 shrink-0 rounded-md bg-[var(--color-canvas)] border border-[var(--color-border)] flex items-center justify-center p-3">
        {thumbnail}
      </div>

      <div className="flex-1 flex flex-col justify-between gap-3 min-w-0">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--color-ink)] leading-snug">
              {title}
            </h2>
            <Badge variant={status === "Set" ? "successSolid" : "neutral"}>
              {status}
            </Badge>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {description}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <Badge
                key={tag}
                variant="info"
                className="!rounded-md !px-2 text-[11px]"
              >
                {tag}
              </Badge>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button size="sm" onClick={onEdit} className="flex-1">
            Edit Template
          </Button>
          <Button size="sm" variant="secondary" onClick={onDuplicate}>
            <Copy className="w-3.5 h-3.5" /> Duplikat
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function AddTemplateCard({
  title = "Mulai dari awal atau salin template",
  description,
  onClick,
}: {
  title?: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-[var(--color-surface)] hover:bg-[var(--color-canvas)] rounded-lg border border-dashed border-[var(--color-border)] hover:border-[var(--color-accent)] p-6 flex flex-col items-center justify-center text-center gap-2 min-h-[208px] transition-colors cursor-pointer"
    >
      <div className="w-10 h-10 rounded-md bg-[var(--color-canvas)] text-[var(--color-accent)] flex items-center justify-center">
        <FilePlus2 className="w-5 h-5" strokeWidth={1.75} />
      </div>
      <p className="text-sm font-semibold text-[var(--color-ink)]">{title}</p>
      <p className="text-xs text-slate-600 max-w-xs">{description}</p>
    </button>
  );
}
