import { z } from "zod";

const textLayer = z.object({
  id: z.string().max(128),
  text: z.string().max(500),
  fontSize: z.number().min(1).max(160),
  leftMm: z.number().min(0).max(600),
  topMm: z.number().min(0).max(600),
  bold: z.boolean(),
  italic: z.boolean(),
  align: z.enum(["left", "center", "right"]),
});

export const cardTemplateSchema = z.object({
  id: z.uuid(),
  sourceId: z.uuid().optional(),
  title: z.string().trim().min(1).max(160),
  desc: z.string().max(1000),
  type: z.enum(["ID_CARD", "PIAGAM"]),
  role: z.enum(["Atlet", "Coach", "Ast. Coach", "Official"]),
  status: z.enum(["Set", "Draft"]),
  language: z.enum(["id", "en"]),
  scopeType: z.enum(["DEFAULT", "CLASSIFICATION", "CLASS"]),
  scopeValue: z.string().max(100),
  tags: z.array(z.string().max(100)).max(10),
  widthMm: z.number().min(25).max(600),
  heightMm: z.number().min(25).max(600),
  usePicture: z.boolean(),
  picLeft: z.number().min(0).max(600),
  picTop: z.number().min(0).max(600),
  picWidth: z.number().min(1).max(600),
  picHeight: z.number().min(1).max(600),
  layers: z.array(textLayer).max(40),
});

export type CardTemplate = z.infer<typeof cardTemplateSchema>;
export type TextLayer = CardTemplate["layers"][number];

export function fillTemplateText(raw: string, values: Record<string, string>) {
  return raw.replace(/\{[^{}]+\}/g, (variable) => values[variable] ?? variable);
}

type StoredTemplate = {
  id: string;
  sourceTemplateId: string | null;
  title: string;
  description: string;
  kind: string;
  jabatan: string;
  status: string;
  language: string;
  scopeType: string;
  scopeValue: string | null;
  widthPx: number;
  heightPx: number;
  showPhoto: boolean;
  layoutJson: Record<string, unknown>;
};

const legacyLayout = z.object({
  elements: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      x: z.number(),
      y: z.number(),
      width: z.number(),
      fontSize: z.number(),
      bold: z.boolean().default(false),
      italic: z.boolean().default(false),
      align: z.enum(["left", "center", "right"]),
    }),
  ),
  photoFrame: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .optional(),
});

export function readCardTemplate(row: StoredTemplate) {
  const legacy = legacyLayout.safeParse(row.layoutJson);
  const mm = (pixels: number) => (pixels * 25.4) / 96;
  const layout = legacy.success
    ? {
        widthMm: mm(row.widthPx),
        heightMm: mm(row.heightPx),
        usePicture: row.showPhoto,
        picLeft: mm(legacy.data.photoFrame?.x ?? 0),
        picTop: mm(legacy.data.photoFrame?.y ?? 0),
        picWidth: mm(legacy.data.photoFrame?.width ?? 100),
        picHeight: mm(legacy.data.photoFrame?.height ?? 125),
        layers: legacy.data.elements.map((element) => ({
          ...element,
          leftMm: mm(
            element.x +
              element.width *
                (element.align === "center"
                  ? 0.5
                  : element.align === "right"
                    ? 1
                    : 0),
          ),
          topMm: mm(element.y),
          fontSize: (element.fontSize * 72) / 96,
        })),
        tags: [],
      }
    : row.layoutJson;
  const parsed = cardTemplateSchema.safeParse({
    ...layout,
    id: row.id,
    sourceId: row.sourceTemplateId ?? undefined,
    title: row.title,
    desc: row.description,
    type: row.kind,
    role:
      row.jabatan === "Pemenang" || row.jabatan === "Semua"
        ? "Atlet"
        : row.jabatan,
    status: row.status === "READY" ? "Set" : "Draft",
    language: row.language,
    scopeType: row.scopeType === "CATEGORY" ? "DEFAULT" : row.scopeType,
    scopeValue: row.scopeValue ?? "",
  });
  return parsed.success ? parsed.data : null;
}
