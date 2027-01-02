"use server";
import { change, check, userError, validDay, type Tx } from "@/lib/tournament";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  athletes,
  competitionClasses,
  competitionEntries,
  competitionEntryAthletes,
  contingentProfiles,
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
import { OFFICIAL_DUTIES, needsLicence } from "@/lib/officials";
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

async function requireOpenRegistration(tx: Tx, contingent: Contingent) {
  const result = await tx.execute<{ allowed: boolean }>(sql`
    select (${registrationIsOpen} or c.admin_override_open) and c.status='UNLOCKED' as allowed
    from events join contingents c on c.event_id=events.id
    where events.id=${contingent.eventId} and c.id=${contingent.id}
    for update of events, c`);
  check(result.rows[0]?.allowed, "Pendaftaran ditutup. Hubungi admin untuk membuka akses.");
}

type Contingent = typeof contingents.$inferSelect;
const MAX_LETTER_BYTES = 2 * 1024 * 1024;

const attached = (value: FormDataEntryValue | null): value is File =>
  value instanceof File && value.size > 0;

function readBiodata(formData: FormData) {
  const text = (key: string) => String(formData.get(key) ?? "").trim();
  const data = {
    fullName: text("fullName"),
    gender: text("gender") as "M" | "F",
    birthPlace: text("birthPlace"),
    birthDate: text("birthDate"),
    beltRank: text("beltRank"),
    weightKg: Number(text("weightKg")),
    heightCm: Number(text("heightCm")),
  };
  check(
    data.fullName &&
      (data.gender === "M" || data.gender === "F") &&
      data.birthPlace &&
      validDay(data.birthDate) &&
      data.beltRank &&
      data.weightKg > 0 &&
      data.heightCm > 0,
    "Mohon lengkapi seluruh biodata atlet dengan benar.",
  );
  return data;
}

/** Buat pendaftaran kelas berstatus Draft. Melempar Error bila syarat tidak terpenuhi. */
async function addDraftEntry(
  tx: Tx,
  contingent: Contingent,
  classId: string,
  athleteIds: string[],
  teamName: string | null,
) {
  const [cls] = await tx
    .select()
    .from(competitionClasses)
    .where(eq(competitionClasses.id, classId));
  check(
    cls && cls.eventId === contingent.eventId && cls.isActive,
    "Kelas pertandingan tidak ditemukan atau tidak aktif.",
  );
  check(
    athleteIds.length >= cls.minAthletes &&
      athleteIds.length <= cls.maxAthletes,
    `Kelas ${cls.searchLabel} membutuhkan ${cls.minAthletes} atlet (dipilih: ${athleteIds.length}).`,
  );
  const members = await tx
    .select()
    .from(athletes)
    .where(
      and(
        eq(athletes.contingentId, contingent.id),
        inArray(athletes.id, athleteIds),
      ),
    );
  check(
    members.length === athleteIds.length,
    "Data atlet tidak valid untuk kontingen ini.",
  );
  const eligibility = checkClassEligibility(cls, members);
  check(
    eligibility.eligible,
    `Tidak memenuhi syarat kelas: ${eligibility.reason}`,
  );
  const [entry] = await tx
    .insert(competitionEntries)
    .values({
      contingentId: contingent.id,
      competitionClassId: cls.id,
      teamName,
      calculatedFee: calculateEntryFee(cls, members.length),
      status: "DRAFT",
    })
    .returning();
  await tx
    .insert(competitionEntryAthletes)
    .values(members.map((ath) => ({ entryId: entry.id, athleteId: ath.id })));
  return cls;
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

      const biodata = readBiodata(formData);
      const classId = String(formData.get("competitionClassId") ?? "");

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

      const [athlete] = await db.insert(athletes).values({
        contingentId: contingent.id,
        ...biodata,
        photoKey,
        identityDocKey,
        beltCertKey,
        docStatus: allDocsUploaded ? "PENDING" : "INCOMPLETE",
      }).returning();
      const cls = classId
        ? await addDraftEntry(db, contingent, classId, [athlete.id], null)
        : null;

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/athletes");
      revalidatePath("/dashboard/entries");
      return {
        success: `Atlet ${biodata.fullName} berhasil ditambahkan${
          cls ? ` ke ${cls.searchLabel} (Draft)` : ""
        }${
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
      if (ath.docStatus === "VERIFIED") {
        return {
          error: "Berkas sudah diverifikasi. Hubungi panitia untuk perubahan.",
        };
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

      const cls = await addDraftEntry(
        db,
        contingent,
        competitionClassId,
        uniqueAthleteIds,
        teamName,
      );

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/athletes");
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
      revalidatePath("/dashboard/athletes");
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
      const open = await db.execute(sql`
        select from revision_requests where entry_id=${entry.id}
        and status in ('AWAITING_PAYMENT','WAITING_CONFIRMATION')`);
      if (open.rowCount)
        return { error: "Tiket pindah kelas untuk nomor ini masih diproses." };
      const members = await db
        .select({ athlete: athletes })
        .from(competitionEntryAthletes)
        .innerJoin(athletes, eq(athletes.id, competitionEntryAthletes.athleteId))
        .where(eq(competitionEntryAthletes.entryId, entry.id));
      const eligibility = checkClassEligibility(
        target,
        members.map(({ athlete }) => athlete),
      );
      if (
        !eligibility.eligible ||
        members.length < target.minAthletes ||
        members.length > target.maxAthletes
      )
        return {
          error: `Kelas tujuan tidak sesuai: ${eligibility.reason ?? `butuh ${target.minAthletes} atlet`}.`,
        };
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

      revalidatePath("/dashboard/athletes");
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

/**
 * Ubah biodata atlet (dan susulkan berkas) selama belum diverifikasi atau lunas.
 */
export async function updateAthleteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (tx) => {
      await requireOpenRegistration(tx, contingent);
      const athleteId = String(formData.get("athleteId") ?? "");
      const [ath] = await tx
        .select()
        .from(athletes)
        .where(
          and(
            eq(athletes.id, athleteId),
            eq(athletes.contingentId, contingent.id),
          ),
        );
      check(ath, "Atlet tidak ditemukan.");
      const entries = await tx
        .select({ status: competitionEntries.status, cls: competitionClasses })
        .from(competitionEntryAthletes)
        .innerJoin(
          competitionEntries,
          eq(competitionEntries.id, competitionEntryAthletes.entryId),
        )
        .innerJoin(
          competitionClasses,
          eq(competitionClasses.id, competitionEntries.competitionClassId),
        )
        .where(eq(competitionEntryAthletes.athleteId, ath.id));
      check(
        ath.docStatus !== "VERIFIED" &&
          entries.every((e) =>
            ["DRAFT", "AWAITING_PAYMENT"].includes(e.status),
          ),
        "Data atlet sudah terkunci. Hubungi panitia untuk perubahan.",
      );

      const data = readBiodata(formData);
      for (const { cls } of entries)
        check(
          cls.gender === "MIXED" || cls.gender === data.gender,
          `Gender tidak sesuai dengan kelas ${cls.searchLabel}.`,
        );

      if (
        data.fullName !== ath.fullName ||
        data.birthDate !== ath.birthDate ||
        data.gender !== ath.gender
      ) {
        // Identitas lintas event mengikuti nama, tanggal lahir, dan gender.
        const moved = await tx.execute(sql`
          update tournament.people p set fingerprint=
            sha256(convert_to(lower(regexp_replace(trim(${data.fullName}),'\\s+',' ','g'))||'|'||${data.birthDate}||'|'||${data.gender},'UTF8'))::text
          from tournament.roster r where r.athlete_id=${ath.id} and p.id=r.person
          and not exists(select from tournament.roster o where o.person=p.id and o.athlete_id<>r.athlete_id)`)
          .catch((error) => {
            if (error?.cause?.code === "23505")
              throw new Error(
                "Nama dan tanggal lahir ini sudah tercatat untuk atlet lain. Hubungi panitia.",
              );
            throw error;
          });
        check(
          moved.rowCount,
          "Atlet ini tercatat di event lain. Hubungi panitia untuk mengubah identitas.",
        );
      }

      const prefix = `contingents/${contingent.id}/athletes`;
      const files = {
        photoKey: ["photoFile", "photos"],
        identityDocKey: ["identityFile", "identity"],
        beltCertKey: ["beltCertFile", "belts"],
      } as const;
      const keys = {
        photoKey: ath.photoKey,
        identityDocKey: ath.identityDocKey,
        beltCertKey: ath.beltCertKey,
      };
      let uploaded = false;
      for (const key of Object.keys(files) as (keyof typeof files)[]) {
        const file = formData.get(files[key][0]);
        if (!attached(file)) continue;
        keys[key] = await uploadFileToMinio(file, `${prefix}/${files[key][1]}`);
        uploaded = true;
      }
      const complete = Object.values(keys).every(Boolean);
      await tx
        .update(athletes)
        .set({
          ...data,
          ...keys,
          ...(uploaded
            ? {
                docStatus: complete ? "PENDING" : "INCOMPLETE",
                docAdminNote: null,
              }
            : {}),
        })
        .where(eq(athletes.id, ath.id));

      revalidatePath("/dashboard");
      revalidatePath("/dashboard/athletes");
      revalidatePath("/dashboard/entries");
      return { success: `Data ${data.fullName} berhasil disimpan.` };
    });
  } catch (err) {
    return { error: userError(err, "Gagal menyimpan data atlet.") };
  }
}

/** Unggah surat pernyataan, surat rekomendasi, atau logo kontingen. */
export async function uploadContingentDocumentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (tx) => {
      const kind = String(formData.get("kind") ?? "");
      const file = formData.get("file");
      check(attached(file), "Pilih berkas terlebih dahulu.");
      check(file.size <= MAX_LETTER_BYTES, "Ukuran berkas maksimal 2 MB.");
      check(contingent.status === "UNLOCKED", "Kontingen masih terkunci.");

      if (kind === "logo") {
        check(file.type === "image/png", "Logo harus berformat PNG.");
        const logoKey = await uploadFileToMinio(
          file,
          `profiles/${session.userId}`,
        );
        await tx
          .update(contingents)
          .set({ logoKey })
          .where(eq(contingents.id, contingent.id));
        await tx
          .update(contingentProfiles)
          .set({ logoKey, updatedAt: new Date() })
          .where(eq(contingentProfiles.ownerUserId, session.userId));
      } else {
        check(
          kind === "statement" || kind === "recommendation",
          "Jenis berkas tidak dikenal.",
        );
        check(file.type === "application/pdf", "Surat harus berformat PDF.");
        const key = await uploadFileToMinio(
          file,
          `contingents/${contingent.id}/letters`,
        );
        await tx
          .update(contingents)
          .set(
            kind === "statement"
              ? { statementLetterKey: key, statementDocStatus: "PENDING" }
              : {
                  recommendationLetterKey: key,
                  recommendationDocStatus: "PENDING",
                },
          )
          .where(eq(contingents.id, contingent.id));
      }
      revalidatePath("/dashboard");
      return { success: "Berkas berhasil diunggah." };
    });
  } catch (err) {
    return { error: userError(err, "Gagal mengunggah berkas.") };
  }
}

/** Tambah atau ubah coach, official, dan manajer tim. */
export async function saveOfficialAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (tx) => {
      const id = String(formData.get("id") ?? "");
      const name = String(formData.get("name") ?? "").trim();
      const duty = String(formData.get("duty") ?? "");
      const phone = String(formData.get("phone") ?? "").trim();
      check(name && name.length <= 120, "Nama lengkap wajib diisi.");
      check(
        (OFFICIAL_DUTIES as readonly string[]).includes(duty),
        "Pilih jabatan yang tersedia.",
      );
      check(
        /^\+?[\d\s()-]{8,22}$/.test(phone),
        "Periksa nomor WhatsApp. Contoh: 0812-3456-7890.",
      );
      check(contingent.status === "UNLOCKED", "Kontingen masih terkunci.");
      if (!id) await requireOpenRegistration(tx, contingent);

      const [old] = id
        ? (
            await tx.execute<{
              name: string;
              duty: string;
              photo_key: string | null;
              cert_key: string | null;
              doc_status: string;
            }>(sql`select name,duty,photo_key,cert_key,doc_status from tournament.officials
              where id::text=${id} and team=${contingent.id} for update`)
          ).rows
        : [];
      check(!id || old, "Data coach atau official tidak ditemukan.");

      const photoFile = formData.get("photoFile");
      const certFile = formData.get("certFile");
      check(
        !attached(photoFile) || photoFile.type.startsWith("image/"),
        "Pas foto harus berformat JPG, PNG, atau WEBP.",
      );
      const prefix = `contingents/${contingent.id}/officials`;
      const photoKey = attached(photoFile)
        ? await uploadFileToMinio(photoFile, `${prefix}/photos`)
        : (old?.photo_key ?? null);
      const certKey = attached(certFile)
        ? await uploadFileToMinio(certFile, `${prefix}/licences`)
        : (old?.cert_key ?? null);

      const unchanged =
        old &&
        old.name === name &&
        old.duty === duty &&
        old.photo_key === photoKey &&
        old.cert_key === certKey;
      const complete = Boolean(photoKey && (certKey || !needsLicence(duty)));
      const status = unchanged
        ? old.doc_status
        : complete
          ? "PENDING"
          : "INCOMPLETE";

      await tx.execute(
        id
          ? sql`update tournament.officials set name=${name},duty=${duty},phone=${phone},
              photo_key=${photoKey},cert_key=${certKey},doc_status=${status},
              doc_note=case when ${!!unchanged} then doc_note end
              where id::text=${id} and team=${contingent.id}`
          : sql`insert into tournament.officials(event_id,team,name,duty,phone,photo_key,cert_key,doc_status)
              values(${contingent.eventId},${contingent.id},${name},${duty},${phone},${photoKey},${certKey},${status})`,
      );
      revalidatePath("/dashboard");
      revalidatePath("/dashboard/officials");
      return { success: `Data ${name} berhasil disimpan.` };
    });
  } catch (err) {
    if ((err as { cause?: { code?: string } })?.cause?.code === "23505")
      return { error: "Nama dengan jabatan ini sudah terdaftar." };
    return { error: userError(err, "Data belum tersimpan.") };
  }
}

export async function deleteOfficialAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const { contingent, session } = await requireContingentOwner();
    return await change(session, formData, async (tx) => {
      await requireOpenRegistration(tx, contingent);
      const removed = await tx.execute(sql`delete from tournament.officials
        where id::text=${String(formData.get("id") ?? "")} and team=${contingent.id}`);
      check(removed.rowCount, "Data coach atau official tidak ditemukan.");
      revalidatePath("/dashboard");
      revalidatePath("/dashboard/officials");
      return { success: "Data berhasil dihapus." };
    });
  } catch (err) {
    return { error: userError(err, "Data belum terhapus.") };
  }
}
