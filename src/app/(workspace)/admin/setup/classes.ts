"use server";

import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  competitionClasses,
  events,
  masterAgeDivisions,
  masterCategories,
  masterClasses,
  masterClassifications,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { change, check, userError } from "@/lib/tournament";

const selectionSchema = z.object({
  selected: z.array(z.uuid()).max(5000),
  prices: z.record(z.uuid(), z.string()),
});

export async function saveEventClasses(ready: boolean, form: FormData) {
  const user = await requireStaffSession(["ADMIN"]);
  const id = z.uuid().parse(form.get("id"));
  const path = `/admin/setup?event=${id}&view=classes`;
  try {
    const selection = selectionSchema.parse(
      JSON.parse(String(form.get("selection"))),
    );
    const selected = new Set(selection.selected);
    await change(user, form, async (tx) => {
      const [event] = await tx
        .select()
        .from(events)
        .where(eq(events.id, id))
        .for("update");
      check(event, "Event tidak ditemukan.");
      if (ready && event.status === "DRAFT") {
        check(
          event.proposalKey &&
            event.posterKey &&
            event.logoKey &&
            event.description?.trim(),
          "Lengkapi dokumen dan deskripsi kejuaraan.",
        );
        check(selected.size > 0, "Pilih minimal satu kelas pertandingan.");
      }
      const existing = await tx
        .select({
          row: competitionClasses,
          assigned: sql<boolean>`exists(select 1 from competition_entries where competition_class_id=competition_classes.id)`,
        })
        .from(competitionClasses)
        .where(eq(competitionClasses.eventId, id));
      const catalog = await tx
        .select({
          row: masterClasses,
          discipline: masterClassifications.discipline,
          ageCategory: masterAgeDivisions.ageCategory,
          level: masterCategories.level,
        })
        .from(masterClasses)
        .innerJoin(
          masterClassifications,
          eq(masterClasses.classificationId, masterClassifications.id),
        )
        .innerJoin(
          masterAgeDivisions,
          eq(masterClasses.divisionId, masterAgeDivisions.id),
        )
        .innerJoin(
          masterCategories,
          eq(masterClasses.categoryId, masterCategories.id),
        )
        .where(eq(masterClasses.isActive, true));
      const existingCodes = new Set(existing.map(({ row }) => row.code));
      const available = new Set([
        ...existing.map(({ row }) => row.id),
        ...catalog
          .filter(({ row }) => !existingCodes.has(row.code))
          .map(({ row }) => row.id),
      ]);
      check(
        selection.selected.every((value) => available.has(value)),
        "Daftar kelas berubah. Muat ulang halaman.",
      );
      const price = (classId: string, fallback: number) => {
        const input = event.enableConditionalClassFee
          ? selection.prices[classId]
          : undefined;
        if (input === undefined) return fallback;
        check(/^\d+$/.test(input), "Periksa harga kelas.");
        return z.coerce.number().int().min(0).max(2147483647).parse(input);
      };
      for (const { row, assigned } of existing) {
        const isActive = selected.has(row.id);
        check(
          !assigned || isActive || !row.isActive,
          "Kelas dengan peserta belum dapat dikeluarkan.",
        );
        const feeAmount = isActive
          ? price(row.id, row.feeAmount)
          : row.feeAmount;
        if (feeAmount !== row.feeAmount || isActive !== row.isActive) {
          await tx
            .update(competitionClasses)
            .set({ isActive, feeAmount })
            .where(
              and(
                eq(competitionClasses.id, row.id),
                eq(competitionClasses.eventId, id),
              ),
            );
        }
      }
      const additions = catalog
        .filter(({ row }) => selected.has(row.id))
        .map(({ row, discipline, ageCategory, level }) => ({
          eventId: id,
          masterClassId: row.id,
          code: row.code,
          searchLabel: row.name,
          discipline,
          ageCategory,
          level,
          gender: row.gender,
          teamType: row.teamType,
          minAthletes: row.minAthletes,
          maxAthletes: row.maxAthletes,
          minWeightKg: row.minWeightKg,
          maxWeightKg: row.maxWeightKg,
          weightLabel: row.weightLabel,
          feeAmount: price(
            row.id,
            event.enableConditionalClassFee
              ? row.defaultFee
              : event.defaultClassFee,
          ),
        }));
      if (additions.length)
        await tx.insert(competitionClasses).values(additions);
      if (ready && event.status === "DRAFT")
        await tx
          .update(events)
          .set({ status: "READY", registrationOpen: false })
          .where(eq(events.id, id));
    });
  } catch (error) {
    redirect(
      `${path}&error=${encodeURIComponent(userError(error, "Kelas belum dapat disimpan."))}`,
    );
  }
  redirect(`${path}&saved=1`);
}
