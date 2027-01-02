"use server";
import { change, check, userError, type Tx } from "@/lib/tournament";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  athletes,
  competitionClasses,
  competitionEntries,
  competitionEntryAthletes,
  contingents,
  db,
  events,
  invoices,
  revisionRequests,
} from "@/db";
import { requireSession } from "@/lib/auth";
import { uploadFileToMinio } from "@/lib/storage";
import { registrationIsOpen } from "@/lib/event-registration";
import { calculateEntryFee, checkClassEligibility } from "@/lib/taekwondo";
import type { ActionState } from "./auth-actions";

async function requireContingentOwner() {
  const session = await requireSession();
  if (session.role !== "KONTINGEN" || !session.contingentId) {
    throw new Error("Akses khusus akun kontingen.");
  }

  const [ctg] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId));

  if (!ctg) {
    throw new Error("Kontingen tidak ditemukan.");
  }
  return { session, contingent: ctg };
}

async function requireOpenRegistration(tx: Tx, contingent: typeof contingents.$inferSelect) {
  const result = await tx.execute<{ allowed: boolean }>(sql`
    select (${registrationIsOpen} or c.admin_override_open) and c.status='UNLOCKED' as allowed
    from events join contingents c on c.event_id=events.id
    where events.id=${contingent.eventId} and c.id=${contingent.id}
    for update of events, c`);
  check(result.rows[0]?.allowed, "Pendaftaran ditutup. Hubungi admin untuk membuka akses.");
}

/**
 * Upload bukti pembayaran untuk semua jenis invoice:
 * 1. CONTINGENT_REGISTRATION (buka lock kontingen)
 * 2. ATHLETE_BATCH (checkout berkali-kali biaya atlet)
 * 3. DATA_REVISION (paywall ganti kelas/revisi data)
 */
export async function uploadInvoiceProofAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (db) => {
      const invoiceId = String(formData.get("invoiceId") ?? "");
      const senderAccountInfo = String(
        formData.get("senderAccountInfo") ?? "",
      ).trim();
      const proofFile = formData.get("proofFile");

      if (!invoiceId || !senderAccountInfo) {
        return { error: "Nama pengirim / rekening bank wajib diisi." };
      }
      if (!(proofFile instanceof File) || proofFile.size === 0) {
        return { error: "File bukti transfer wajib diunggah." };
      }

      const [inv] = await db
        .select()
        .from(invoices)
        .where(
          and(
            eq(invoices.id, invoiceId),
            eq(invoices.contingentId, contingent.id),
          ),
        );

      if (!inv) {
        return { error: "Tagihan tidak ditemukan." };
      }
      if (inv.status === "APPROVED") {
        return { error: "Tagihan ini sudah terverifikasi lunas." };
      }

      const proofKey = await uploadFileToMinio(
        proofFile,
        `contingents/${contingent.id}/payments`,
      );

      await db
        .update(invoices)
        .set({
          paymentProofKey: proofKey,
          senderAccountInfo,
          status: "WAITING_CONFIRMATION",
          adminNote: null,
        })
        .where(eq(invoices.id, inv.id));

      if (inv.type === "CONTINGENT_REGISTRATION") {
        await db
          .update(contingents)
          .set({ status: "PENDING_VERIFICATION" })
          .where(eq(contingents.id, contingent.id));
      }

      if (inv.type === "DATA_REVISION") {
        await db
          .update(revisionRequests)
          .set({ status: "WAITING_CONFIRMATION" })
          .where(eq(revisionRequests.invoiceId, inv.id));
      }

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/invoices");
      return {
        success:
          "Bukti pembayaran berhasil diunggah! Menunggu verifikasi panitia.",
      };
    });
  } catch (err) {
    return { error: userError(err, "Gagal mengunggah bukti.") };
  }
}

/**
 * Tambah Atlet baru + upload dokumen (Pas Foto, Akta/KK/KTP, Sertifikat Sabuk).
 * Hanya bisa diakses bila status kontingen sudah UNLOCKED.
 */
export async function createAthleteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (db) => {
      await requireOpenRegistration(db, contingent);
      if (contingent.status !== "UNLOCKED") {
        return {
          error:
            "Akun kontingen masih terkunci. Selesaikan pembayaran kontingen terlebih dahulu.",
        };
      }

      const fullName = String(formData.get("fullName") ?? "").trim();
      const gender = String(formData.get("gender") ?? "") as "M" | "F";
      const birthPlace = String(formData.get("birthPlace") ?? "").trim();
      const birthDate = String(formData.get("birthDate") ?? "").trim();
      const beltRank = String(formData.get("beltRank") ?? "").trim();
      const weightKg = Number(formData.get("weightKg"));
      const heightCm = Number(formData.get("heightCm"));

      if (
        !fullName ||
        (gender !== "M" && gender !== "F") ||
        !birthPlace ||
        !birthDate ||
        !beltRank ||
        !Number.isFinite(weightKg) ||
        weightKg <= 0 ||
        !Number.isFinite(heightCm) ||
        heightCm <= 0
      ) {
        return { error: "Mohon lengkapi seluruh biodata atlet dengan benar." };
      }

      const photoFile = formData.get("photoFile");
      const identityFile = formData.get("identityFile");
      const beltCertFile = formData.get("beltCertFile");

      let photoKey: string | null = null;
      let identityDocKey: string | null = null;
      let beltCertKey: string | null = null;

      const prefix = `contingents/${contingent.id}/athletes`;
      if (photoFile instanceof File && photoFile.size > 0) {
        photoKey = await uploadFileToMinio(photoFile, `${prefix}/photos`);
      }
      if (identityFile instanceof File && identityFile.size > 0) {
        identityDocKey = await uploadFileToMinio(
          identityFile,
          `${prefix}/identity`,
        );
      }
      if (beltCertFile instanceof File && beltCertFile.size > 0) {
        beltCertKey = await uploadFileToMinio(beltCertFile, `${prefix}/belts`);
      }

      const allDocsUploaded = Boolean(
        photoKey && identityDocKey && beltCertKey,
      );

      await db.insert(athletes).values({
        contingentId: contingent.id,
        fullName,
        gender,
        birthPlace,
        birthDate,
        beltRank,
        weightKg,
        heightCm,
        photoKey,
        identityDocKey,
        beltCertKey,
        docStatus: allDocsUploaded ? "PENDING" : "INCOMPLETE",
      });

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/athletes");
      revalidatePath("/dashboard/entries");
      return {
        success: `Atlet ${fullName} berhasil ditambahkan${
          allDocsUploaded
            ? " dan berkas siap diverifikasi."
            : " (berkas belum lengkap, dapat disusulkan)."
        }`,
      };
    });
  } catch (err) {
    return { error: userError(err, "Gagal menyimpan data atlet.") };
  }
}

/**
 * Susulkan / perbarui dokumen atlet (Foto, Akta/KK, Sertifikat Sabuk)
 */
export async function updateAthleteDocumentsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (db) => {
      const athleteId = String(formData.get("athleteId") ?? "");

      const [ath] = await db
        .select()
        .from(athletes)
        .where(
          and(
            eq(athletes.id, athleteId),
            eq(athletes.contingentId, contingent.id),
          ),
        );

      if (!ath) {
        return { error: "Atlet tidak ditemukan." };
      }

      const prefix = `contingents/${contingent.id}/athletes`;
      const photoFile = formData.get("photoFile");
      const identityFile = formData.get("identityFile");
      const beltCertFile = formData.get("beltCertFile");

      const photoKey =
        photoFile instanceof File && photoFile.size > 0
          ? await uploadFileToMinio(photoFile, `${prefix}/photos`)
          : ath.photoKey;
      const identityDocKey =
        identityFile instanceof File && identityFile.size > 0
          ? await uploadFileToMinio(identityFile, `${prefix}/identity`)
          : ath.identityDocKey;
      const beltCertKey =
        beltCertFile instanceof File && beltCertFile.size > 0
          ? await uploadFileToMinio(beltCertFile, `${prefix}/belts`)
          : ath.beltCertKey;

      const complete = Boolean(photoKey && identityDocKey && beltCertKey);

      await db
        .update(athletes)
        .set({
          photoKey,
          identityDocKey,
          beltCertKey,
          docStatus: complete ? "PENDING" : "INCOMPLETE",
          docAdminNote: null,
        })
        .where(eq(athletes.id, ath.id));

      revalidatePath("/dashboard/athletes");
      return { success: "Berkas atlet berhasil diperbarui." };
    });
  } catch (err) {
    return { error: userError(err, "Gagal mengunggah berkas.") };
  }
}

/**
 * Daftarkan atlet (Individual / Pair / Beregu / Mixed Team Freestyle) ke Kelas Pertandingan.
 */
export async function createCompetitionEntryAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (db) => {
      await requireOpenRegistration(db, contingent);
      if (contingent.status !== "UNLOCKED") {
        return { error: "Kontingen masih terkunci." };
      }

      const competitionClassId = String(
        formData.get("competitionClassId") ?? "",
      );
      const teamName = String(formData.get("teamName") ?? "").trim() || null;
      const athleteIds = formData
        .getAll("athleteIds")
        .map((v) => String(v))
        .filter(Boolean);

      const uniqueAthleteIds = Array.from(new Set(athleteIds));
      if (!competitionClassId || uniqueAthleteIds.length === 0) {
        return { error: "Pilih atlet dan kelas pertandingan terlebih dahulu." };
      }

      const [cls] = await db
        .select()
        .from(competitionClasses)
        .where(eq(competitionClasses.id, competitionClassId));

      if (!cls || cls.eventId !== contingent.eventId || !cls.isActive) {
        return {
          error: "Kelas pertandingan tidak ditemukan atau tidak aktif.",
        };
      }

      if (
        uniqueAthleteIds.length < cls.minAthletes ||
        uniqueAthleteIds.length > cls.maxAthletes
      ) {
        return {
          error: `Kelas ${cls.searchLabel} membutuhkan ${cls.minAthletes} atlet (dipilih: ${uniqueAthleteIds.length}).`,
        };
      }

      const selectedAthletes = await db
        .select()
        .from(athletes)
        .where(
          and(
            eq(athletes.contingentId, contingent.id),
            inArray(athletes.id, uniqueAthleteIds),
          ),
        );

      if (selectedAthletes.length !== uniqueAthleteIds.length) {
        return { error: "Data atlet tidak valid untuk kontingen ini." };
      }

      const eligibility = checkClassEligibility(cls, selectedAthletes);
      if (!eligibility.eligible) {
        return {
          error: `Tidak memenuhi syarat kelas: ${eligibility.reason}`,
        };
      }

      const calculatedFee = calculateEntryFee(cls, selectedAthletes.length);

      const [entry] = await db
        .insert(competitionEntries)
        .values({
          contingentId: contingent.id,
          competitionClassId: cls.id,
          teamName,
          calculatedFee,
          status: "DRAFT",
        })
        .returning();

      await db.insert(competitionEntryAthletes).values(
        selectedAthletes.map((ath) => ({
          entryId: entry.id,
          athleteId: ath.id,
        })),
      );

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/entries");
      revalidatePath("/dashboard/invoices");
      return {
        success: `Berhasil mendaftarkan ke ${cls.searchLabel} (Draft - siap checkout).`,
      };
    });
  } catch (err) {
    return { error: userError(err, "Gagal mendaftarkan kelas.") };
  }
}

export async function deleteDraftEntryAction(formData: FormData) {
  if (!formData.has("confirm")) return;
  const { contingent, session } = await requireContingentOwner();
  await change(session, formData, async (db) => {
    const entryId = String(formData.get("entryId") ?? "");

    await db
      .delete(competitionEntries)
      .where(
        and(
          eq(competitionEntries.id, entryId),
          eq(competitionEntries.contingentId, contingent.id),
          eq(competitionEntries.status, "DRAFT"),
        ),
      );

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/entries");
    revalidatePath("/dashboard/invoices");
  });
}

/**
 * Checkout fleksibel berkali-kali untuk nomor pertandingan yang berstatus DRAFT.
 */
export async function checkoutAthleteBatchAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (db) => {
      await requireOpenRegistration(db, contingent);
      const requestedIds = formData
        .getAll("entryIds")
        .map((v) => String(v))
        .filter(Boolean);

      const draftEntries = await db
        .select()
        .from(competitionEntries)
        .where(
          and(
            eq(competitionEntries.contingentId, contingent.id),
            eq(competitionEntries.status, "DRAFT"),
            ...(requestedIds.length > 0
              ? [inArray(competitionEntries.id, requestedIds)]
              : []),
          ),
        );

      if (draftEntries.length === 0) {
        return {
          error: "Tidak ada pendaftaran berstatus Draft untuk di-checkout.",
        };
      }

      const totalAmount = draftEntries.reduce(
        (acc, item) => acc + item.calculatedFee,
        0,
      );
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();

      const [invoice] = await db
        .insert(invoices)
        .values({
          invoiceNumber: `INV-ATL-${Date.now().toString().slice(-6)}-${suffix}`,
          contingentId: contingent.id,
          type: "ATHLETE_BATCH",
          totalAmount,
          status: "UNPAID",
        })
        .returning();

      await db
        .update(competitionEntries)
        .set({
          status: "AWAITING_PAYMENT",
          invoiceId: invoice.id,
        })
        .where(
          inArray(
            competitionEntries.id,
            draftEntries.map((e) => e.id),
          ),
        );

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/entries");
      revalidatePath("/dashboard/invoices");
      return {
        success: `Invoice ${invoice.invoiceNumber} berhasil dibuat untuk ${draftEntries.length} nomor pertandingan! Silakan unggah bukti pembayaran.`,
      };
    });
  } catch (err) {
    return { error: userError(err, "Gagal membuat invoice.") };
  }
}

/**
 * Paywall Ganti Data / Pindah Kelas untuk pendaftaran yang sudah PAID_LOCKED.
 */
export async function requestPaidRevisionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (db) => {
      const entryId = String(formData.get("entryId") ?? "");
      const targetClassId = String(formData.get("targetClassId") ?? "");
      const reason = String(formData.get("reason") ?? "").trim();

      if (!entryId || !targetClassId || !reason) {
        return {
          error: "Pilih kelas tujuan dan tulis alasan revisi terlebih dahulu.",
        };
      }

      const [entry] = await db
        .select()
        .from(competitionEntries)
        .where(
          and(
            eq(competitionEntries.id, entryId),
            eq(competitionEntries.contingentId, contingent.id),
          ),
        );

      if (!entry || entry.status !== "PAID_LOCKED") {
        return {
          error:
            "Revisi berbayar hanya berlaku untuk pendaftaran yang sudah terkunci (Lunas).",
        };
      }

      if (entry.competitionClassId === targetClassId) {
        return { error: "Kelas tujuan sama dengan kelas saat ini." };
      }

      const [event] = await db
        .select()
        .from(events)
        .where(eq(events.id, contingent.eventId));

      const [target] = await db
        .select()
        .from(competitionClasses)
        .where(eq(competitionClasses.id, targetClassId));
      if (!target?.isActive || target.eventId !== contingent.eventId)
        return { error: "Kelas tujuan tidak valid." };
      const revisionFee = event?.revisionFee ?? 75000;
      const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();

      const [revInvoice] = await db
        .insert(invoices)
        .values({
          invoiceNumber: `INV-REV-${Date.now().toString().slice(-6)}-${suffix}`,
          contingentId: contingent.id,
          type: "DATA_REVISION",
          totalAmount: revisionFee,
          status: "UNPAID",
        })
        .returning();

      await db.insert(revisionRequests).values({
        contingentId: contingent.id,
        entryId: entry.id,
        targetClassId,
        reason,
        invoiceId: revInvoice.id,
        status: "AWAITING_PAYMENT",
      });

      revalidatePath("/dashboard/entries");
      revalidatePath("/dashboard/invoices");
      return {
        success: `Tiket revisi dibuat (${revInvoice.invoiceNumber}). Silakan bayar & unggah bukti di menu Tagihan agar diproses panitia.`,
      };
    });
  } catch (err) {
    return { error: userError(err, "Gagal mengajukan revisi.") };
  }
}
