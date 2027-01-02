"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { events } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { uploadFileToMinio } from "@/lib/storage";
import { canAmend, change, check } from "@/lib/tournament";

export async function saveMaterials(draft: boolean, form: FormData) {
  const staff = await requireStaffSession(["ADMIN"]);
  const id = z.uuid().parse(form.get("id"));
  const step = z.enum(["documents", "description"]).parse(form.get("step"));
  await change(staff, form, async (tx) => {
    const [current] = await tx
      .select({
        event: events,
        locked: sql<boolean>`tournament.is_locked(events)`,
      })
      .from(events)
      .where(eq(events.id, id))
      .for("update");
    check(
      current &&
        canAmend(current.locked, staff.role, String(form.get("reason") ?? "")),
      "Event terkunci.",
    );
    if (step === "description") {
      const description = z
        .string()
        .trim()
        .max(20000)
        .parse(form.get("description"));
      check(draft || !!description, "Isi deskripsi kegiatan.");
      await tx.update(events).set({ description }).where(eq(events.id, id));
      return;
    }
    const files: Partial<
      Record<"proposalKey" | "logoKey" | "posterKey", File>
    > = {};
    for (const key of ["proposalKey", "logoKey", "posterKey"] as const) {
      const file = form.get(key);
      if (!(file instanceof File) || !file.size) {
        check(draft || !!current.event[key], "Lengkapi dokumen kejuaraan.");
        continue;
      }
      const types =
        key === "proposalKey"
          ? ["application/pdf"]
          : ["image/jpeg", "image/png", "image/webp"];
      check(
        file.size <= 3 * 1024 * 1024 && types.includes(file.type),
        "Periksa format dan ukuran berkas.",
      );
      files[key] = file;
    }
    const updates: Record<string, string> = {};
    for (const [key, file] of Object.entries(files))
      updates[key] = await uploadFileToMinio(file, "events/" + id);
    if (Object.keys(updates).length)
      await tx.update(events).set(updates).where(eq(events.id, id));
  });
  if (draft) redirect(`/admin/setup?event=${id}&view=${step}&saved=1`);
  redirect(
    step === "documents"
      ? `/admin/setup?event=${id}&view=description`
      : `/admin/setup?event=${id}&view=classes`,
  );
}
