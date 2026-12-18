"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  athletes,
  competitionEntries,
  contingents,
  db,
  invoices,
  revisionRequests,
  weighInLogs,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";

export async function verifyInvoiceAction(formData: FormData) {
  const staff = await requireStaffSession(["SUPER_ADMIN", "ADMIN_VERIFIKASI"]);
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const decision = String(formData.get("decision") ?? ""); // "APPROVE" | "REJECT"
  const adminNote = String(formData.get("adminNote") ?? "").trim() || null;

  const [inv] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.id, invoiceId));

  if (!inv) return;

  if (decision === "APPROVE") {
    await db
      .update(invoices)
      .set({
        status: "APPROVED",
        adminNote,
        verifiedByUserId: staff.userId,
        verifiedAt: new Date(),
      })
      .where(eq(invoices.id, inv.id));

    if (inv.type === "CONTINGENT_REGISTRATION") {
      await db
        .update(contingents)
        .set({
          status: "UNLOCKED",
          unlockedAt: new Date(),
        })
        .where(eq(contingents.id, inv.contingentId));
    } else if (inv.type === "ATHLETE_BATCH") {
      await db
        .update(competitionEntries)
        .set({ status: "PAID_LOCKED" })
        .where(eq(competitionEntries.invoiceId, inv.id));
    } else if (inv.type === "DATA_REVISION") {
      const [rev] = await db
        .select()
        .from(revisionRequests)
        .where(eq(revisionRequests.invoiceId, inv.id));

      if (rev) {
        await db
          .update(competitionEntries)
          .set({ competitionClassId: rev.targetClassId })
          .where(eq(competitionEntries.id, rev.entryId));

        await db
          .update(revisionRequests)
          .set({ status: "APPROVED" })
          .where(eq(revisionRequests.id, rev.id));
      }
    }
  } else if (decision === "REJECT") {
    await db
      .update(invoices)
      .set({
        status: "REJECTED",
        adminNote: adminNote ?? "Bukti transfer tidak sesuai / belum masuk.",
        verifiedByUserId: staff.userId,
        verifiedAt: new Date(),
      })
      .where(eq(invoices.id, inv.id));

    if (inv.type === "CONTINGENT_REGISTRATION") {
      await db
        .update(contingents)
        .set({ status: "LOCKED" })
        .where(eq(contingents.id, inv.contingentId));
    } else if (inv.type === "DATA_REVISION") {
      await db
        .update(revisionRequests)
        .set({ status: "REJECTED" })
        .where(eq(revisionRequests.invoiceId, inv.id));
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/payments");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/invoices");
  revalidatePath("/dashboard/entries");
}

export async function verifyAthleteDocsAction(formData: FormData) {
  await requireStaffSession(["SUPER_ADMIN", "ADMIN_VERIFIKASI"]);
  const athleteId = String(formData.get("athleteId") ?? "");
  const decision = String(formData.get("decision") ?? ""); // "VERIFIED" | "REJECTED"
  const docAdminNote =
    String(formData.get("docAdminNote") ?? "").trim() || null;

  if (decision !== "VERIFIED" && decision !== "REJECTED") return;

  await db
    .update(athletes)
    .set({
      docStatus: decision,
      docAdminNote:
        decision === "REJECTED"
          ? docAdminNote ?? "Berkas kurang jelas / tidak sesuai."
          : null,
    })
    .where(eq(athletes.id, athleteId));

  revalidatePath("/admin");
  revalidatePath("/admin/athletes");
  revalidatePath("/dashboard/athletes");
}

export async function recordWeighInAction(formData: FormData) {
  const staff = await requireStaffSession(["SUPER_ADMIN", "PETUGAS_TIMBANG"]);
  const entryId = String(formData.get("entryId") ?? "");
  const athleteId = String(formData.get("athleteId") ?? "");
  const measuredWeightKg = Number(formData.get("measuredWeightKg"));
  const result = String(formData.get("result") ?? "") as
    | "PASSED"
    | "OVERWEIGHT"
    | "UNDERWEIGHT"
    | "DISQUALIFIED";
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!entryId || !athleteId || !Number.isFinite(measuredWeightKg)) return;

  const [existing] = await db
    .select()
    .from(weighInLogs)
    .where(
      and(
        eq(weighInLogs.entryId, entryId),
        eq(weighInLogs.athleteId, athleteId)
      )
    );

  if (existing) {
    await db
      .update(weighInLogs)
      .set({
        measuredWeightKg,
        result,
        notes,
        checkedByUserId: staff.userId,
        checkedAt: new Date(),
      })
      .where(eq(weighInLogs.id, existing.id));
  } else {
    await db.insert(weighInLogs).values({
      entryId,
      athleteId,
      measuredWeightKg,
      result,
      notes,
      checkedByUserId: staff.userId,
      checkedAt: new Date(),
    });
  }

  revalidatePath("/admin/weigh-in");
}
