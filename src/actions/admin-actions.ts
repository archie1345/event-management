"use server";
import { allowed, change, check } from "@/lib/tournament";
import { sql } from "drizzle-orm";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  athletes,
  competitionEntries,
  contingents,
  invoices,
  revisionRequests,
  weighInLogs,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";

export async function verifyInvoiceAction(formData: FormData) {
  const staff = await requireStaffSession();
  check(allowed(staff.role, "verify"), "Akses ditolak.");
  await change(staff, formData, async (db) => {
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
  });
}

export async function verifyAthleteDocsAction(formData: FormData) {
  const staff = await requireStaffSession();
  check(allowed(staff.role, "verify"), "Akses ditolak.");
  await change(staff, formData, async (db) => {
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
            ? (docAdminNote ?? "Berkas kurang jelas / tidak sesuai.")
            : null,
      })
      .where(eq(athletes.id, athleteId));

    revalidatePath("/admin");
    revalidatePath("/admin/athletes");
    revalidatePath("/dashboard/athletes");
  });
}

/** Setujui atau tolak surat kontingen dan berkas coach/official. */
export async function verifyTeamDocumentAction(formData: FormData) {
  const staff = await requireStaffSession();
  check(allowed(staff.role, "verify"), "Akses ditolak.");
  await change(staff, formData, async (tx) => {
    const id = String(formData.get("recordId") ?? "");
    const kind = String(formData.get("kind") ?? "");
    const fileKey = String(formData.get("fileKey") ?? "");
    const decision = String(formData.get("decision") ?? "");
    const reject = decision === "REJECTED";
    const note = reject
      ? String(formData.get("note") ?? "").trim() ||
        "Berkas kurang jelas / tidak sesuai."
      : null;
    check(reject || decision === "VERIFIED", "Keputusan tidak dikenal.");
    // fileKey memastikan yang disetujui adalah berkas yang dilihat panitia.
    const updated = await tx.execute(
      kind === "official"
        ? sql`update tournament.officials set doc_status=${decision},doc_note=${note}
            where id::text=${id} and concat_ws(',',photo_key,cert_key)=${fileKey} and doc_status<>'INCOMPLETE'`
        : kind === "statement"
          ? sql`update contingents set statement_doc_status=${decision}::document_status,doc_admin_note=${note}
              where id::text=${id} and statement_letter_key=${fileKey}`
          : sql`update contingents set recommendation_doc_status=${decision}::document_status,doc_admin_note=${note}
              where id::text=${id} and recommendation_letter_key=${fileKey}`,
    );
    check(updated.rowCount, "Berkas sudah berubah. Muat ulang halaman.");
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/officials");
  });
}

export async function recordWeighInAction(formData: FormData) {
  const staff = await requireStaffSession();
  await change(staff, formData, async (db) => {
    check(allowed(staff.role, "edit"), "Akses ditolak.");
    const entryId = String(formData.get("entryId") ?? "");
    const athleteId = String(formData.get("athleteId") ?? "");
    const measuredWeightKg = Number(formData.get("measuredWeightKg"));
    const result = String(formData.get("result") ?? "") as
      "PASSED" | "OVERWEIGHT" | "UNDERWEIGHT" | "DISQUALIFIED";
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!entryId || !athleteId || !Number.isFinite(measuredWeightKg)) return;

    check(
      measuredWeightKg > 0 &&
        measuredWeightKg < 500 &&
        ["PASSED", "OVERWEIGHT", "UNDERWEIGHT", "DISQUALIFIED"].includes(
          result,
        ),
      "Hasil timbang tidak valid.",
    );
    const eligible = await db.execute(
      sql`select c.event_id from competition_entry_athletes a join competition_entries e on e.id=a.entry_id join competition_classes c on e.competition_class_id=c.id where e.id=${entryId} and a.athlete_id=${athleteId} and e.status='PAID_LOCKED' and c.discipline='KYORUGI' for update of e`,
    );
    check(
      eligible.rows[0]?.event_id === formData.get("eventId"),
      "Pendaftaran tidak valid.",
    );
    const [existing] = await db
      .select({
        id: weighInLogs.id,
        version: sql<string>`xmin::text`,
        weight: weighInLogs.measuredWeightKg,
        source: weighInLogs.source,
      })
      .from(weighInLogs)
      .where(
        and(
          eq(weighInLogs.entryId, entryId),
          eq(weighInLogs.athleteId, athleteId),
        ),
      );

    check(
      (existing?.version ?? "") === formData.get("version"),
      "Hasil telah berubah. Muat ulang.",
    );
    if (existing) {
      check(
        existing.weight == null ||
          (formData.has("confirm") &&
            String(formData.get("reason") ?? "").trim()),
        "Konfirmasi dan alasan koreksi wajib.",
      );
      const nextSource =
        existing.weight != null
          ? existing.source && !existing.source.startsWith("Koreksi manual")
            ? `Koreksi manual · ${existing.source}`
            : (existing.source ?? "Koreksi manual")
          : existing.source
            ? `Manual · ${existing.source}`
            : "Manual";
      await db
        .update(weighInLogs)
        .set({
          measuredWeightKg,
          result,
          notes,
          source: nextSource,
          checkedByUserId: staff.userId,
          checkedAt: new Date(),
        })
        .where(eq(weighInLogs.id, existing.id));
    } else {
      await db.insert(weighInLogs).values({
        entryId,
        athleteId,
        source: "Manual",
        measuredWeightKg,
        result,
        notes,
        checkedByUserId: staff.userId,
        checkedAt: new Date(),
      });
    }

    revalidatePath("/admin/weigh-in");
  });
}
