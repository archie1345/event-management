import { createCanvas, loadImage } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";
import { fillTemplateText, type CardTemplate } from "./certificate-template";
import { getFileFromMinio } from "./storage";

export type PrintableCard = {
  row: { backgroundKey: string | null };
  template: CardTemplate;
  values: Record<string, string>;
  photoKey?: string | null;
};

const PX_PER_MM = 5;

async function storedImage(key: string) {
  const resource = await getFileFromMinio(key);
  return resource.Body
    ? loadImage(Buffer.from(await resource.Body.transformToByteArray()))
    : null;
}

async function drawCard(
  { row, template, values, photoKey }: PrintableCard,
  background: boolean,
) {
  const canvas = createCanvas(
    Math.round(template.widthMm * PX_PER_MM),
    Math.round(template.heightMm * PX_PER_MM),
  );
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (background) {
    if (row.backgroundKey) {
      const image = await storedImage(row.backgroundKey);
      if (image) ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.strokeStyle = "#20324a";
      ctx.lineWidth = 5;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
    }
  }
  const photo =
    photoKey && template.usePicture ? await storedImage(photoKey) : null;
  if (photo) {
    const [x, y, w, h] = [
      template.picLeft,
      template.picTop,
      template.picWidth,
      template.picHeight,
    ].map((mm) => mm * PX_PER_MM);
    const scale = Math.max(w / photo.width, h / photo.height);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(
      photo,
      (photo.width - sw) / 2,
      (photo.height - sh) / 2,
      sw,
      sh,
      x,
      y,
      w,
      h,
    );
  }
  ctx.fillStyle = background && row.backgroundKey ? "#20324a" : "#18263a";
  ctx.textBaseline = "top";
  for (const layer of template.layers) {
    const size = ((layer.fontSize * 25.4) / 72) * PX_PER_MM;
    ctx.font = `${layer.italic ? "italic " : ""}${layer.bold ? "bold " : ""}${size}px sans-serif`;
    ctx.textAlign = layer.align;
    const space =
      layer.align === "center"
        ? 2 * Math.min(layer.leftMm, template.widthMm - layer.leftMm)
        : layer.align === "right"
          ? layer.leftMm
          : template.widthMm - layer.leftMm;
    if (space <= 0) continue;
    fillTemplateText(layer.text, values)
      .split("\n")
      .forEach((line, index) =>
        ctx.fillText(
          line,
          layer.leftMm * PX_PER_MM,
          layer.topMm * PX_PER_MM + size * 1.2 * index,
          space * PX_PER_MM,
        ),
      );
  }
  return canvas.toBuffer("image/png");
}

/** Satu kartu atau piagam per halaman. */
export async function cardsPdf(cards: PrintableCard[], background = true) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(cards[0].template.title);
  pdf.setLanguage(cards[0].template.language);
  for (const card of cards) {
    const width = (card.template.widthMm * 72) / 25.4;
    const height = (card.template.heightMm * 72) / 25.4;
    pdf.addPage([width, height]).drawImage(
      await pdf.embedPng(await drawCard(card, background)),
      { x: 0, y: 0, width, height },
    );
  }
  return Buffer.from(await pdf.save());
}
