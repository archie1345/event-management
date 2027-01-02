"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { documentTemplates, events } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { cardTemplateSchema, type CardTemplate } from "@/lib/certificate-template";
import { change, check, userError } from "@/lib/tournament";

export async function saveCardTemplate(eventId: string, input: CardTemplate) {
  const staff = await requireStaffSession(["ADMIN"]);
  try {
    const event = z.uuid().parse(eventId);
    const template = cardTemplateSchema.parse(input);
    await change(staff, new FormData(), async (tx) => {
      const [current] = await tx.select({ id: events.id }).from(events).where(eq(events.id, event)).for("update");
      check(current, "Event tidak ditemukan.");
      const [existing] = await tx.select().from(documentTemplates).where(eq(documentTemplates.id, template.id));
      check(!existing || (existing.eventId === event && ["PIAGAM", "ID_CARD"].includes(existing.kind)), "Template berada di luar event.");
      if (template.sourceId) {
        const [source] = await tx.select({ id: documentTemplates.id }).from(documentTemplates).where(
          and(eq(documentTemplates.id, template.sourceId), or(isNull(documentTemplates.eventId), eq(documentTemplates.eventId, event))),
        );
        check(source, "Template sumber tidak ditemukan.");
      }
      const scope = template.type === "ID_CARD" ? "DEFAULT" : template.scopeType;
      const scopeValue = scope === "DEFAULT" ? null : template.scopeValue.trim();
      if (scope !== "DEFAULT") check(scopeValue, "Isi kelas atau klasifikasi template.");
      const status = template.status === "Set" ? "READY" : "DRAFT";
      if (status === "READY") check(template.layers.length > 0, "Tambahkan teks sebelum menandai template siap.");
      const data = {
        kind: template.type,
        title: template.title,
        description: template.desc,
        jabatan: template.role,
        scopeType: scope,
        scopeValue,
        language: template.language,
        status,
        widthPx: Math.round(template.widthMm * 96 / 25.4),
        heightPx: Math.round(template.heightMm * 96 / 25.4),
        showPhoto: template.usePicture,
        layoutJson: template,
        updatedAt: new Date(),
        updatedByUserId: staff.userId,
      };
      if (existing) {
        await tx.update(documentTemplates).set(data).where(and(eq(documentTemplates.id, template.id), eq(documentTemplates.eventId, event)));
      } else {
        await tx.insert(documentTemplates).values({ ...data, id: template.id, eventId: event, sourceTemplateId: template.sourceId });
      }
    });
  } catch (error) {
    return { error: userError(error, "Periksa ukuran, posisi, dan isi template.") };
  }
  revalidatePath("/admin/templates/piagam");
  return { success: true };
}
