import "dotenv/config";
import bcrypt from "bcryptjs";
import { and, eq, isNull, sql } from "drizzle-orm";
import {
  athletes,
  classWinners,
  competitionClasses,
  competitionEntries,
  competitionEntryAthletes,
  contingentProfiles,
  contingents,
  db as database,
  DEFAULT_CONTINGENT_PERMISSIONS,
  documentTemplates,
  events,
  invoices,
  masterAgeDivisions,
  masterCategories,
  masterClasses,
  masterClassifications,
  matches,
  notifications,
  users,
  weighInLogs,
} from "./index";
import { ensureBucketExists } from "../lib/storage";

type NewClassSeed = Omit<
  typeof competitionClasses.$inferInsert,
  "id" | "eventId"
>;

function buildKyorugiClasses(): NewClassSeed[] {
  const result: NewClassSeed[] = [];

  const divisions: Array<{
    ageCategory: "PRA_CADET" | "CADET" | "JUNIOR" | "SENIOR";
    ageLabel: string;
    weighInSession: string;
    maleWeights: number[];
    femaleWeights: number[];
  }> = [
    {
      ageCategory: "PRA_CADET",
      ageLabel: "Pra-Cadet",
      weighInSession: "H-1 Sesi 1 (09:00 - 11:00 WIB) - Meja Timbang A",
      maleWeights: [22, 24, 26, 28, 31, 34, 37, -37],
      femaleWeights: [20, 22, 24, 26, 29, 32, 35, -35],
    },
    {
      ageCategory: "CADET",
      ageLabel: "Cadet",
      weighInSession: "H-1 Sesi 2 (11:00 - 13:00 WIB) - Meja Timbang A",
      maleWeights: [33, 37, 41, 45, 49, 53, 57, 61, 65, -65],
      femaleWeights: [29, 33, 37, 41, 44, 47, 51, 55, 59, -59],
    },
    {
      ageCategory: "JUNIOR",
      ageLabel: "Junior",
      weighInSession: "H-1 Sesi 3 (13:30 - 15:30 WIB) - Meja Timbang B",
      maleWeights: [45, 48, 51, 55, 59, 63, 68, 73, 78, -78],
      femaleWeights: [42, 44, 46, 49, 52, 55, 59, 63, 68, -68],
    },
    {
      ageCategory: "SENIOR",
      ageLabel: "Senior",
      weighInSession: "H-1 Sesi 4 (15:30 - 17:30 WIB) - Meja Timbang B",
      maleWeights: [54, 58, 63, 68, 74, 80, 87, -87],
      femaleWeights: [46, 49, 53, 57, 62, 67, 73, -73],
    },
  ];

  for (const level of ["PRESTASI", "PEMULA"] as const) {
    const levelLabel = level === "PRESTASI" ? "Prestasi" : "Pemula";
    const fee = level === "PRESTASI" ? 450000 : 375000;

    for (const div of divisions) {
      for (const gender of ["M", "F"] as const) {
        const weights = gender === "M" ? div.maleWeights : div.femaleWeights;
        const genderText = gender === "M" ? "Putra" : "Putri";

        weights.forEach((w, idx) => {
          const isOver = w < 0;
          const absW = Math.abs(w);
          const prevW = idx === 0 ? null : Math.abs(weights[idx - 1]);
          const shortTag = isOver ? `${gender}+${absW}` : `${gender}-${absW}`;
          const weightLabel = isOver
            ? `${shortTag} (Over ${absW}.0 kg)`
            : prevW
              ? `${shortTag} (${prevW}.01 - ${absW}.0 kg)`
              : `${shortTag} (Max ${absW}.0 kg)`;

          const codeSuffix = isOver ? `O${absW}` : `U${absW}`;
          const code = `KYORUGI-${level}-${div.ageCategory}-${gender}-${codeSuffix}`;
          const searchLabel = `Kyorugi ${levelLabel} ${div.ageLabel} ${genderText} ${shortTag}`;

          result.push({
            code,
            searchLabel,
            discipline: "KYORUGI",
            level,
            ageCategory: div.ageCategory,
            gender,
            teamType: "INDIVIDUAL",
            minAthletes: 1,
            maxAthletes: 1,
            minWeightKg: isOver ? absW : prevW,
            maxWeightKg: isOver ? null : absW,
            weightLabel,
            feeAmount: fee,
            pricingUnit: "PER_ENTRY",
            weighInScheduleAt: new Date("2027-02-12T09:00:00+07:00"),
            weighInSessionLabel: div.weighInSession,
            isActive: true,
          });
        });
      }
    }
  }

  return result;
}

function buildPoomsaeClasses(): NewClassSeed[] {
  const result: NewClassSeed[] = [];

  const recognizedAges: Array<{
    ageCategory: "PRA_CADET" | "CADET" | "JUNIOR" | "SENIOR";
    label: string;
  }> = [
    { ageCategory: "PRA_CADET", label: "Pra-Cadet" },
    { ageCategory: "CADET", label: "Cadet" },
    { ageCategory: "JUNIOR", label: "Junior" },
    { ageCategory: "SENIOR", label: "Senior" },
  ];

  for (const level of ["PRESTASI", "PEMULA"] as const) {
    const levelLabel = level === "PRESTASI" ? "Prestasi" : "Pemula";
    for (const age of recognizedAges) {
      for (const gender of ["M", "F"] as const) {
        const gLabel = gender === "M" ? "Putra" : "Putri";
        result.push({
          code: `POOMSAE-REC-${level}-${age.ageCategory}-IND-${gender}`,
          searchLabel: `Poomsae Recognized ${levelLabel} ${age.label} Individual ${gLabel} (${gender})`,
          discipline: "POOMSAE_RECOGNIZED",
          level,
          ageCategory: age.ageCategory,
          gender,
          teamType: "INDIVIDUAL",
          minAthletes: 1,
          maxAthletes: 1,
          feeAmount: level === "PRESTASI" ? 450000 : 375000,
          pricingUnit: "PER_ENTRY",
          isActive: true,
        });
      }

      if (level === "PRESTASI") {
        result.push({
          code: `POOMSAE-REC-PRESTASI-${age.ageCategory}-PAIR`,
          searchLabel: `Poomsae Recognized Prestasi ${age.label} Pair (Campuran 2 Atlet)`,
          discipline: "POOMSAE_RECOGNIZED",
          level: "PRESTASI",
          ageCategory: age.ageCategory,
          gender: "MIXED",
          teamType: "PAIR",
          minAthletes: 2,
          maxAthletes: 2,
          feeAmount: 750000,
          pricingUnit: "PER_ENTRY",
          isActive: true,
        });

        for (const gender of ["M", "F"] as const) {
          const gLabel = gender === "M" ? "Putra" : "Putri";
          result.push({
            code: `POOMSAE-REC-PRESTASI-${age.ageCategory}-TEAM-${gender}`,
            searchLabel: `Poomsae Recognized Prestasi ${age.label} Beregu ${gLabel} (3 Atlet)`,
            discipline: "POOMSAE_RECOGNIZED",
            level: "PRESTASI",
            ageCategory: age.ageCategory,
            gender,
            teamType: "TEAM",
            minAthletes: 3,
            maxAthletes: 3,
            feeAmount: 1050000,
            pricingUnit: "PER_ENTRY",
            isActive: true,
          });
        }
      }
    }
  }

  const freestyleAges: Array<{
    ageCategory: "UNDER_17" | "OVER_17";
    label: string;
  }> = [
    { ageCategory: "UNDER_17", label: "Under 17" },
    { ageCategory: "OVER_17", label: "Over 17" },
  ];

  for (const age of freestyleAges) {
    for (const gender of ["M", "F"] as const) {
      const gLabel = gender === "M" ? "Putra" : "Putri";
      result.push({
        code: `POOMSAE-FREE-PRESTASI-${age.ageCategory}-IND-${gender}`,
        searchLabel: `Poomsae Freestyle Prestasi ${age.label} Individual ${gLabel} (${gender})`,
        discipline: "POOMSAE_FREESTYLE",
        level: "PRESTASI",
        ageCategory: age.ageCategory,
        gender,
        teamType: "INDIVIDUAL",
        minAthletes: 1,
        maxAthletes: 1,
        feeAmount: 500000,
        pricingUnit: "PER_ENTRY",
        isActive: true,
      });
    }

    result.push({
      code: `POOMSAE-FREE-PRESTASI-${age.ageCategory}-PAIR`,
      searchLabel: `Poomsae Freestyle Prestasi ${age.label} Pair (Campuran 2 Atlet)`,
      discipline: "POOMSAE_FREESTYLE",
      level: "PRESTASI",
      ageCategory: age.ageCategory,
      gender: "MIXED",
      teamType: "PAIR",
      minAthletes: 2,
      maxAthletes: 2,
      feeAmount: 850000,
      pricingUnit: "PER_ENTRY",
      isActive: true,
    });

    result.push({
      code: `POOMSAE-FREE-PRESTASI-${age.ageCategory}-MIXED-TEAM`,
      searchLabel: `Poomsae Freestyle Prestasi ${age.label} Mixed Team (5 Atlet)`,
      discipline: "POOMSAE_FREESTYLE",
      level: "PRESTASI",
      ageCategory: age.ageCategory,
      gender: "MIXED",
      teamType: "TEAM",
      minAthletes: 5,
      maxAthletes: 5,
      feeAmount: 1500000,
      pricingUnit: "PER_ENTRY",
      isActive: true,
    });
  }

  return result;
}

function buildDefaultTemplates(eventId: string, adminId: string) {
  return [
    {
      eventId,
      kind: "ID_CARD",
      title: "ID Card Atlet",
      description: "Kartu tanda pengenal resmi untuk seluruh atlet bertanding.",
      jabatan: "Atlet",
      scopeType: "DEFAULT",
      language: "id",
      status: "READY",
      widthPx: 420,
      heightPx: 594,
      showPhoto: true,
      accentColor: "#2768e8",
      updatedByUserId: adminId,
      layoutJson: {
        elements: [
          {
            id: "hdr-event",
            text: "{Nama_Event}",
            x: 32,
            y: 28,
            width: 356,
            fontSize: 13,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "role-badge",
            text: "{Jabatan}",
            x: 32,
            y: 300,
            width: 356,
            fontSize: 22,
            align: "center",
            bold: true,
            italic: false,
            color: "#69b0ff",
          },
          {
            id: "ath-name",
            text: "{Nama}",
            x: 32,
            y: 344,
            width: 356,
            fontSize: 20,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "ath-team",
            text: "{Tim}",
            x: 32,
            y: 382,
            width: 356,
            fontSize: 14,
            align: "center",
            bold: false,
            italic: false,
            color: "#9aa8bc",
          },
          {
            id: "ath-class",
            text: "{Kelas}",
            x: 32,
            y: 416,
            width: 356,
            fontSize: 12,
            align: "center",
            bold: false,
            italic: false,
            color: "#9aa8bc",
          },
          {
            id: "ath-id",
            text: "ID: {id}",
            x: 32,
            y: 536,
            width: 356,
            fontSize: 11,
            align: "center",
            bold: true,
            italic: false,
            color: "#6e7f97",
          },
        ],
        photoFrame: { x: 130, y: 84, width: 160, height: 196 },
      },
    },
    {
      eventId,
      kind: "ID_CARD",
      title: "ID Card Coach & Official",
      description: "Kartu akses area matras untuk Coach, Ast. Coach, Official, dan Manajer.",
      jabatan: "Coach",
      scopeType: "DEFAULT",
      language: "id",
      status: "READY",
      widthPx: 420,
      heightPx: 594,
      showPhoto: true,
      accentColor: "#14905b",
      updatedByUserId: adminId,
      layoutJson: {
        elements: [
          {
            id: "hdr-event",
            text: "{Nama_Event}",
            x: 32,
            y: 28,
            width: 356,
            fontSize: 13,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "role-badge",
            text: "{Jabatan}",
            x: 32,
            y: 300,
            width: 356,
            fontSize: 22,
            align: "center",
            bold: true,
            italic: false,
            color: "#66d9a6",
          },
          {
            id: "off-name",
            text: "{Nama}",
            x: 32,
            y: 344,
            width: 356,
            fontSize: 20,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "off-team",
            text: "{Tim}",
            x: 32,
            y: 384,
            width: 356,
            fontSize: 14,
            align: "center",
            bold: false,
            italic: false,
            color: "#9aa8bc",
          },
          {
            id: "off-id",
            text: "ID: {id}",
            x: 32,
            y: 536,
            width: 356,
            fontSize: 11,
            align: "center",
            bold: true,
            italic: false,
            color: "#6e7f97",
          },
        ],
        photoFrame: { x: 130, y: 84, width: 160, height: 196 },
      },
    },
    {
      eventId,
      kind: "PIAGAM",
      title: "Piagam Penghargaan Juara",
      description: "Sertifikat resmi peraih medali Emas, Perak, dan Perunggu seluruh kelas.",
      jabatan: "Pemenang",
      scopeType: "DEFAULT",
      language: "id",
      status: "READY",
      widthPx: 842,
      heightPx: 595,
      showPhoto: false,
      accentColor: "#2768e8",
      updatedByUserId: adminId,
      layoutJson: {
        elements: [
          {
            id: "cert-heading",
            text: "PIAGAM PENGHARGAAN",
            x: 120,
            y: 64,
            width: 602,
            fontSize: 30,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "cert-sub",
            text: "{Nama_Event}",
            x: 120,
            y: 110,
            width: 602,
            fontSize: 16,
            align: "center",
            bold: false,
            italic: false,
            color: "#69b0ff",
          },
          {
            id: "cert-given",
            text: "Diberikan kepada:",
            x: 120,
            y: 176,
            width: 602,
            fontSize: 14,
            align: "center",
            bold: false,
            italic: true,
            color: "#9aa8bc",
          },
          {
            id: "cert-name",
            text: "{Nama}",
            x: 100,
            y: 214,
            width: 642,
            fontSize: 32,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "cert-team",
            text: "Kontingen: {Tim}",
            x: 120,
            y: 268,
            width: 602,
            fontSize: 15,
            align: "center",
            bold: false,
            italic: false,
            color: "#9aa8bc",
          },
          {
            id: "cert-rank",
            text: "Sebagai {Juara} ({Medali}) — {Kelas}",
            x: 100,
            y: 322,
            width: 642,
            fontSize: 18,
            align: "center",
            bold: true,
            italic: false,
            color: "#efb960",
          },
          {
            id: "cert-footer",
            text: "{Lokasi_Event} · {Tanggal_Event}",
            x: 120,
            y: 486,
            width: 602,
            fontSize: 13,
            align: "center",
            bold: false,
            italic: false,
            color: "#6e7f97",
          },
        ],
        photoFrame: { x: 672, y: 176, width: 104, height: 132 },
      },
    },
    {
      eventId,
      kind: "PIAGAM",
      title: "Certificate of Achievement (Prestasi)",
      description: "English-language certificate override scoped to Prestasi category.",
      jabatan: "Pemenang",
      scopeType: "CATEGORY",
      scopeValue: "PRESTASI",
      language: "en",
      status: "DRAFT",
      widthPx: 842,
      heightPx: 595,
      showPhoto: false,
      accentColor: "#14905b",
      updatedByUserId: adminId,
      layoutJson: {
        elements: [
          {
            id: "cert-heading",
            text: "CERTIFICATE OF ACHIEVEMENT",
            x: 120,
            y: 64,
            width: 602,
            fontSize: 28,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "cert-sub",
            text: "{Nama_Event}",
            x: 120,
            y: 110,
            width: 602,
            fontSize: 16,
            align: "center",
            bold: false,
            italic: false,
            color: "#66d9a6",
          },
          {
            id: "cert-name",
            text: "{Nama}",
            x: 100,
            y: 214,
            width: 642,
            fontSize: 32,
            align: "center",
            bold: true,
            italic: false,
            color: "#f4f6fb",
          },
          {
            id: "cert-rank",
            text: "{Juara} ({Medali}) — {Kelas}",
            x: 100,
            y: 318,
            width: 642,
            fontSize: 18,
            align: "center",
            bold: true,
            italic: false,
            color: "#efb960",
          },
          {
            id: "cert-footer",
            text: "{Lokasi_Event} · {Tanggal_Event}",
            x: 120,
            y: 486,
            width: 602,
            fontSize: 13,
            align: "center",
            bold: false,
            italic: false,
            color: "#6e7f97",
          },
        ],
        photoFrame: { x: 672, y: 176, width: 104, height: 132 },
      },
    },
    {
      eventId,
      kind: "SURAT",
      title: "Surat Pernyataan Kontingen",
      description: "Dokumen resmi kesanggupan mematuhi regulasi kejuaraan & sportivitas kontingen.",
      jabatan: "Manajer",
      scopeType: "DEFAULT",
      language: "id",
      status: "READY",
      widthPx: 595,
      heightPx: 842,
      showPhoto: false,
      accentColor: "#2768e8",
      updatedByUserId: adminId,
      layoutJson: {
        headerTitle: "PANITIA PELAKSANA {Nama_Event}",
        headerSubtitle: "{Lokasi_Event} · Jadwal Pelaksanaan: {Tanggal_Event}",
        subject: "SURAT PERNYATAAN TANGGUNG JAWAB KONTINGEN",
        body: "Yang bertanda tangan di bawah ini, Manajer Kontingen {Tim}, menyatakan dengan sesungguhnya bahwa seluruh data atlet, berat badan, tingkat sabuk, serta dokumen keabsahan yang didaftarkan pada {Nama_Event} adalah benar dan dapat dipertanggungjawabkan.\n\nApabila di kemudian hari ditemukan ketidaksesuaian dokumen atau pelanggaran tata tertib pertandingan, Kontingen {Tim} bersedia menerima sanksi diskualifikasi sesuai peraturan World Taekwondo & PBTI tanpa tuntutan pengembalian biaya pendaftaran.",
        footerNote:
          "Ditandatangani di atas meterai Rp 10.000 oleh Manajer Kontingen dan diunggah pada portal pendaftaran sebelum batas akhir registrasi.",
        signerRole: "Manajer Kontingen",
      },
    },
    {
      eventId,
      kind: "SURAT",
      title: "Surat Rekomendasi Pengcab / Dojang",
      description: "Format surat rekomendasi pengiriman kontingen dari Pengcab TI atau Kepala Dojang.",
      jabatan: "Manajer",
      scopeType: "DEFAULT",
      language: "id",
      status: "READY",
      widthPx: 595,
      heightPx: 842,
      showPhoto: false,
      accentColor: "#2768e8",
      updatedByUserId: adminId,
      layoutJson: {
        headerTitle: "PENGURUS CABANG TAEKWONDO INDONESIA",
        headerSubtitle: "Rekomendasi Pengiriman Tim ke {Nama_Event}",
        subject: "SURAT REKOMENDASI KONTINGEN",
        body: "Pengurus Cabang / Pimpinan Dojang dengan ini memberikan rekomendasi penuh kepada Kontingen {Tim} untuk mengikuti {Nama_Event} yang diselenggarakan pada {Tanggal_Event} bertempat di {Lokasi_Event}.\n\nDemikian surat rekomendasi ini diterbitkan agar dapat dipergunakan sebagaimana mestinya dalam tahapan verifikasi berkas kejuaraan.",
        footerNote: "Wajib dibubuhi stempel basah Pengcab TI Kota/Kabupaten atau Dojang asal.",
        signerRole: "Ketua Pengcab / Kepala Pelatih",
      },
    },
  ];
}

async function seed() {
  console.log("Seeding Joonbi Taekwondo Event Management database (3-role model)...");

  try {
    await ensureBucketExists();
    console.log("S3/MinIO bucket siap.");
  } catch (err) {
    console.warn(
      "Skip S3 bucket init (pastikan container S3 aktif saat upload):",
      err instanceof Error ? err.message : err,
    );
  }

  await database.transaction(async (db) => {
    if (process.argv.includes("--reset")) {
      const url = new URL(process.env.DATABASE_URL ?? "");
      if (
        !["localhost", "127.0.0.1"].includes(url.hostname) ||
        url.pathname !== "/tkd_event" ||
        process.env.NODE_ENV === "production"
      ) {
        throw new Error("Reset hanya tersedia untuk database lokal tkd_event.");
      }
      await db.execute(sql`truncate table
        notifications, document_templates, class_winners, password_reset_tokens,
        tournament.published_sides, tournament.drafts, tournament.history,
        tournament.transfers, tournament.membership, tournament.roster,
        tournament.people, tournament.officials, matches, weigh_in_logs,
        revision_requests, competition_entry_athletes, competition_entries,
        invoices, athletes, contingents, contingent_profiles,
        competition_classes, master_classes, master_age_divisions,
        master_classifications, master_categories, events, users
        restart identity cascade`);
    } else {
      await db.execute(sql`
        delete from users
        where email = 'event@tkd.local'
          and not exists (select 1 from contingents where owner_user_id = users.id)
          and not exists (select 1 from invoices where verified_by_user_id = users.id)
          and not exists (select 1 from weigh_in_logs where checked_by_user_id = users.id)
      `);
    }

    // 1. Seed 3-role core staff accounts first so we can attribute audit logs
    const defaultPasswordHash = await bcrypt.hash("panitia123", 10);
    const staffAccounts = [
      {
        username: "admin",
        name: "Admin Kejuaraan",
        email: "admin@tkd.local",
        phone: "081130001001",
        role: "ADMIN" as const,
      },
      {
        username: "panitia",
        name: "Panitia Operasional",
        email: "panitia@tkd.local",
        phone: "081130001002",
        role: "PANITIA" as const,
      },
    ];

    const userByEmail = new Map<string, string>();
    for (const acc of staffAccounts) {
      await db
        .insert(users)
        .values({ ...acc, passwordHash: defaultPasswordHash })
        .onConflictDoNothing({ target: users.username });
      const [row] = await db
        .select({ id: users.id, role: users.role, username: users.username })
        .from(users)
        .where(eq(users.email, acc.email));
      if (row) {
        if (row.role !== acc.role || row.username !== acc.username) {
          await db
            .update(users)
            .set({ role: acc.role, name: acc.name, username: acc.username })
            .where(eq(users.id, row.id));
        }
        userByEmail.set(acc.email, row.id);
      }
    }

    const adminId = userByEmail.get("admin@tkd.local")!;
    const panitiaId = userByEmail.get("panitia@tkd.local")!;

    await db.execute(
      sql`select set_config('tkd.actor', ${adminId}, true), set_config('tkd.reason', 'Inisialisasi seeder Joonbi (ADMIN, PANITIA, KONTINGEN)', true)`,
    );

    // 2. Seed Global Master Class Catalog (Divisi Usia, Klasifikasi, Kategori, Daftar Kelas)
    const divisionSeeds = [
      {
        code: "PRA_CADET",
        name: "Pra-Cadet",
        ageCategory: "PRA_CADET" as const,
        minAge: 8,
        maxAge: 11,
        description: "Usia 8 - 11 tahun",
        sortOrder: 1,
      },
      {
        code: "CADET",
        name: "Cadet",
        ageCategory: "CADET" as const,
        minAge: 12,
        maxAge: 14,
        description: "Usia 12 - 14 tahun",
        sortOrder: 2,
      },
      {
        code: "JUNIOR",
        name: "Junior",
        ageCategory: "JUNIOR" as const,
        minAge: 15,
        maxAge: 17,
        description: "Usia 15 - 17 tahun",
        sortOrder: 3,
      },
      {
        code: "SENIOR",
        name: "Senior",
        ageCategory: "SENIOR" as const,
        minAge: 18,
        maxAge: 35,
        description: "Usia 18 tahun ke atas",
        sortOrder: 4,
      },
      {
        code: "UNDER_17",
        name: "Under 17",
        ageCategory: "UNDER_17" as const,
        minAge: 12,
        maxAge: 17,
        description: "Freestyle di bawah 17 tahun",
        sortOrder: 5,
      },
      {
        code: "OVER_17",
        name: "Over 17",
        ageCategory: "OVER_17" as const,
        minAge: 18,
        maxAge: 35,
        description: "Freestyle 17 tahun ke atas",
        sortOrder: 6,
      },
    ];
    for (const d of divisionSeeds) {
      await db
        .insert(masterAgeDivisions)
        .values(d)
        .onConflictDoNothing({ target: masterAgeDivisions.code });
    }

    const classificationSeeds = [
      {
        code: "KYORUGI",
        name: "Kyorugi",
        discipline: "KYORUGI" as const,
        requiresWeight: true,
        description: "Pertandingan tarung berdasarkan batasan berat badan.",
        sortOrder: 1,
      },
      {
        code: "POOMSAE_RECOGNIZED",
        name: "Poomsae Recognized",
        discipline: "POOMSAE_RECOGNIZED" as const,
        requiresWeight: false,
        description: "Jurus baku resmi World Taekwondo (Individu, Pair, Beregu).",
        sortOrder: 2,
      },
      {
        code: "POOMSAE_FREESTYLE",
        name: "Poomsae Freestyle",
        discipline: "POOMSAE_FREESTYLE" as const,
        requiresWeight: false,
        description: "Jurus kreasi bebas dengan iringan musik & akrobatik.",
        sortOrder: 3,
      },
    ];
    for (const c of classificationSeeds) {
      await db
        .insert(masterClassifications)
        .values(c)
        .onConflictDoNothing({ target: masterClassifications.code });
    }

    const categorySeeds = [
      {
        code: "PRESTASI",
        name: "Prestasi",
        level: "PRESTASI" as const,
        description: "Kategori prestasi dengan bagan eliminasi penuh & kuota atlet per tim.",
        sortOrder: 1,
      },
      {
        code: "PEMULA",
        name: "Festival / Pemula",
        level: "PEMULA" as const,
        description: "Kategori pembinaan / festival bagi atlet pemula.",
        sortOrder: 2,
      },
    ];
    for (const cat of categorySeeds) {
      await db
        .insert(masterCategories)
        .values(cat)
        .onConflictDoNothing({ target: masterCategories.code });
    }

    const divRows = await db.select().from(masterAgeDivisions);
    const clsRows = await db.select().from(masterClassifications);
    const catRows = await db.select().from(masterCategories);
    const divByCode = new Map(divRows.map((r) => [r.code, r.id]));
    const clsByCode = new Map(clsRows.map((r) => [r.code, r.id]));
    const catByCode = new Map(catRows.map((r) => [r.code, r.id]));

    const allClassDefinitions = [
      ...buildKyorugiClasses(),
      ...buildPoomsaeClasses(),
    ];

    for (const c of allClassDefinitions) {
      const divisionId = divByCode.get(c.ageCategory);
      const classificationId = clsByCode.get(c.discipline);
      const categoryId = catByCode.get(c.level);
      if (!divisionId || !classificationId || !categoryId) continue;

      await db
        .insert(masterClasses)
        .values({
          code: c.code,
          name: c.searchLabel,
          divisionId,
          classificationId,
          categoryId,
          gender: c.gender,
          teamType: c.teamType ?? "INDIVIDUAL",
          minAthletes: c.minAthletes ?? 1,
          maxAthletes: c.maxAthletes ?? 1,
          hasWeightLimit:
            c.discipline === "KYORUGI" ||
            c.minWeightKg != null ||
            c.maxWeightKg != null,
          minWeightKg: c.minWeightKg ?? null,
          maxWeightKg: c.maxWeightKg ?? null,
          weightLabel: c.weightLabel ?? null,
          defaultFee: c.feeAmount,
          isActive: true,
        })
        .onConflictDoNothing({ target: masterClasses.code });
    }

    const masterClassRows = await db.select().from(masterClasses);
    const masterIdByCode = new Map(masterClassRows.map((m) => [m.code, m.id]));

    // 3. Upsert Primary Active Event + Secondary Multi-Event + Draft Event
    let [event] = await db
      .select()
      .from(events)
      .where(eq(events.slug, "kejurprov-tkd-open-2027"));

    if (!event) {
      [event] = await db
        .insert(events)
        .values({
          name: "Kejuaraan Taekwondo Championship 2027",
          slug: "kejurprov-tkd-open-2027",
          status: "OPEN",
          startDate: "2027-02-13",
          endDate: "2027-02-15",
          registrationStartDate: "2027-01-01",
          registrationEndDate: "2027-02-08",
          provinceCode: "35",
          province: "Jawa Timur",
          cityCode: "3578",
          city: "Kota Surabaya",
          districtCode: "357808",
          district: "Gubeng",
          villageCode: "3578081003",
          village: "Airlangga",
          venueAddress: "GOR Utama Jawa Timur, Jl. Kertajaya Indah Timur",
          location: "GOR Utama Jawa Timur, Kota Surabaya, Jawa Timur",
          description:
            "<p><strong>Kejuaraan Provinsi Taekwondo Open Jawa Timur 2027</strong> mempertandingkan nomor Kyorugi (Prestasi &amp; Pemula), Poomsae Recognized, dan Poomsae Freestyle dengan sistem penilaian PSS terbaru.</p>",
          bankName: "BCA",
          bankAccountNumber: "1234567890",
          bankAccountHolder: "PANITIA TAEKWONDO CHAMPIONSHIP",
          contactPerson: "Sabeum Nim Budi Santoso",
          contactPhone: "081130001001",
          quotaPrestasi: 600,
          quotaFestival: 900,
          enableContingentFee: true,
          contingentFee: 250000,
          differentLevelFees: true,
          defaultClassFee: 400000,
          prestasiClassFee: 450000,
          festivalClassFee: 375000,
          enableConditionalClassFee: true,
          kyorugiOneClassPerAthlete: true,
          poomsaeLockDivision: true,
          preventDuplicateIdentity: true,
          revisionFee: 75000,
          activeBatchName: "Batch 1 (Gelombang Utama)",
          registrationOpen: true,
          transferPolicy: "BOTH_TEAMS",
          allowExceptions: false,
          finalDay: "2027-02-15",
          eventDateLabel: "13 - 15 Februari 2027",
        })
        .returning();
    } else if (!event.startDate || !event.provinceCode) {
      [event] = await db
        .update(events)
        .set({
          status: event.registrationOpen ? "OPEN" : "READY",
          startDate: event.startDate ?? "2027-02-13",
          endDate: event.endDate ?? "2027-02-15",
          registrationStartDate: event.registrationStartDate ?? "2027-01-01",
          registrationEndDate: event.registrationEndDate ?? "2027-02-08",
          provinceCode: event.provinceCode ?? "35",
          province: event.province ?? "Jawa Timur",
          cityCode: event.cityCode ?? "3578",
          city: event.city ?? "Kota Surabaya",
          districtCode: event.districtCode ?? "357808",
          district: event.district ?? "Gubeng",
          venueAddress:
            event.venueAddress ?? "GOR Utama Jawa Timur, Jl. Kertajaya Indah",
          contactPerson: event.contactPerson ?? "Sabeum Nim Budi Santoso",
          contactPhone: event.contactPhone ?? "081130001001",
          quotaPrestasi: event.quotaPrestasi ?? 600,
          quotaFestival: event.quotaFestival ?? 900,
        })
        .where(eq(events.id, event.id))
        .returning();
    }

    // Secondary OPEN event so Kontingen can browse & join multiple events
    let [secondEvent] = await db
      .select()
      .from(events)
      .where(eq(events.slug, "malang-open-tkd-2027"));
    if (!secondEvent) {
      [secondEvent] = await db
        .insert(events)
        .values({
          name: "Malang Raya Open Taekwondo Cup 2027",
          slug: "malang-open-tkd-2027",
          status: "OPEN",
          startDate: "2027-05-14",
          endDate: "2027-05-16",
          registrationStartDate: "2027-01-01",
          registrationEndDate: "2027-05-05",
          provinceCode: "35",
          province: "Jawa Timur",
          cityCode: "3573",
          city: "Kota Malang",
          districtCode: "357302",
          district: "Klojen",
          venueAddress: "GOR Ken Arok Kota Malang",
          location: "GOR Ken Arok, Kota Malang, Jawa Timur",
          description:
            "<p>Kejuaraan Terbuka Taekwondo Malang Raya 2027 untuk pembinaan atlet Kyorugi dan Poomsae tingkat pelajar &amp; mahasiswa.</p>",
          bankName: "Mandiri",
          bankAccountNumber: "1440012345678",
          bankAccountHolder: "PANITIA MALANG OPEN TKD",
          contactPerson: "Sabeum Hendra",
          contactPhone: "081234560099",
          quotaPrestasi: 400,
          quotaFestival: 600,
          enableContingentFee: true,
          contingentFee: 200000,
          differentLevelFees: true,
          prestasiClassFee: 425000,
          festivalClassFee: 350000,
          enableConditionalClassFee: true,
          registrationOpen: true,
          finalDay: "2027-05-16",
          eventDateLabel: "14 - 16 Mei 2027",
        })
        .returning();
    }

    // Draft event to demonstrate Draft resumption in Event Management
    const [draftEvent] = await db
      .select()
      .from(events)
      .where(eq(events.slug, "walikota-cup-surabaya-2027"));
    if (!draftEvent) {
      await db.insert(events).values({
        name: "Piala Walikota Surabaya Taekwondo 2027",
        slug: "walikota-cup-surabaya-2027",
        status: "DRAFT",
        startDate: "2027-08-20",
        endDate: "2027-08-22",
        registrationEndDate: "2027-08-10",
        provinceCode: "35",
        province: "Jawa Timur",
        cityCode: "3578",
        city: "Kota Surabaya",
        districtCode: "357806",
        district: "Sawahan",
        location: "Kota Surabaya, Jawa Timur",
        bankName: "Bank Jatim",
        bankAccountNumber: "0012345678",
        bankAccountHolder: "PENGCAB TI KOTA SURABAYA",
        registrationOpen: false,
        finalDay: "2027-08-22",
        eventDateLabel: "20 - 22 Agustus 2027",
      });
    }

    // 4. Seed Event Competition Classes linked to Master Classes
    await db
      .insert(competitionClasses)
      .values(
        allClassDefinitions.map((cls) => ({
          ...cls,
          eventId: event.id,
          masterClassId: masterIdByCode.get(cls.code) ?? null,
        })),
      )
      .onConflictDoNothing({
        target: [competitionClasses.eventId, competitionClasses.code],
      });

    // Link any pre-existing competition_classes missing master_class_id
    const unlinked = await db
      .select({ id: competitionClasses.id, code: competitionClasses.code })
      .from(competitionClasses)
      .where(
        and(
          eq(competitionClasses.eventId, event.id),
          isNull(competitionClasses.masterClassId),
        ),
      );
    for (const row of unlinked) {
      const mId = masterIdByCode.get(row.code);
      if (mId) {
        await db
          .update(competitionClasses)
          .set({ masterClassId: mId })
          .where(eq(competitionClasses.id, row.id));
      }
    }

    // Instantiate a subset of classes on secondEvent too
    if (secondEvent) {
      await db
        .insert(competitionClasses)
        .values(
          allClassDefinitions.slice(0, 40).map((cls) => ({
            ...cls,
            eventId: secondEvent.id,
            masterClassId: masterIdByCode.get(cls.code) ?? null,
            feeAmount: cls.level === "PRESTASI" ? 425000 : 350000,
          })),
        )
        .onConflictDoNothing({
          target: [competitionClasses.eventId, competitionClasses.code],
        });
    }

    // 5. Seed Contingent (KONTINGEN role) accounts, reusable profiles, & event teams
    const contingentSeeds = [
      {
        username: "kontingen",
        email: "kontingen@tkd.local",
        managerName: "Manajer Kontingen Demo",
        phone: "081234560001",
        teamName: "Kontingen Demo Surabaya",
        address: "Jl. Dharmawangsa No. 45, Airlangga",
        provinceCode: "35",
        province: "Jawa Timur",
        cityCode: "3578",
        city: "Kota Surabaya",
        districtCode: "357808",
        district: "Gubeng",
        status: "UNLOCKED" as const,
      },
      {
        username: "malang",
        email: "malang@tkd.local",
        managerName: "Sabeum Hendra Wijaya",
        phone: "081234560002",
        teamName: "Garuda Taekwondo Malang",
        address: "Jl. Ijen Besar No. 18, Oro-oro Dowo",
        provinceCode: "35",
        province: "Jawa Timur",
        cityCode: "3573",
        city: "Kota Malang",
        districtCode: "357302",
        district: "Klojen",
        status: "UNLOCKED" as const,
      },
      {
        username: "sidoarjo",
        email: "sidoarjo@tkd.local",
        managerName: "Sabeum Rina Kusuma",
        phone: "081234560003",
        teamName: "Satria Muda Sidoarjo",
        address: "Jl. Pahlawan No. 12, Lemahputro",
        provinceCode: "35",
        province: "Jawa Timur",
        cityCode: "3515",
        city: "Kabupaten Sidoarjo",
        districtCode: "351508",
        district: "Sidoarjo",
        status: "PENDING_VERIFICATION" as const,
      },
    ];

    const teamByEmail = new Map<string, string>();
    for (const c of contingentSeeds) {
      await db
        .insert(users)
        .values({
          username: c.username,
          name: c.managerName,
          email: c.email,
          phone: c.phone,
          role: "KONTINGEN",
          permissions: DEFAULT_CONTINGENT_PERMISSIONS,
          passwordHash: defaultPasswordHash,
        })
        .onConflictDoNothing({ target: users.username });

      const [u] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, c.email));
      if (!u) continue;
      userByEmail.set(c.email, u.id);

      await db
        .insert(contingentProfiles)
        .values({
          ownerUserId: u.id,
          name: c.teamName,
          address: c.address,
          provinceCode: c.provinceCode,
          province: c.province,
          cityCode: c.cityCode,
          city: c.city,
          districtCode: c.districtCode,
          district: c.district,
          contactPerson: c.managerName,
          contactWhatsapp: c.phone,
          contactEmail: c.email,
        })
        .onConflictDoNothing({ target: contingentProfiles.ownerUserId });

      let [ctg] = await db
        .select({ id: contingents.id })
        .from(contingents)
        .where(
          and(
            eq(contingents.ownerUserId, u.id),
            eq(contingents.eventId, event.id),
          ),
        );

      if (!ctg) {
        [ctg] = await db
          .insert(contingents)
          .values({
            eventId: event.id,
            ownerUserId: u.id,
            name: c.teamName,
            address: c.address,
            provinceCode: c.provinceCode,
            province: c.province,
            cityCode: c.cityCode,
            city: c.city,
            districtCode: c.districtCode,
            district: c.district,
            contactEmail: c.email,
            managerName: c.managerName,
            managerWhatsapp: c.phone,
            status: c.status,
            unlockedAt: c.status === "UNLOCKED" ? new Date() : null,
          })
          .returning({ id: contingents.id });
      }
      teamByEmail.set(c.email, ctg.id);
    }

    // Backfill contingentProfiles for any user-created KONTINGEN accounts that have contingents
    const existingContingents = await db.select().from(contingents);
    for (const ctg of existingContingents) {
      await db
        .insert(contingentProfiles)
        .values({
          ownerUserId: ctg.ownerUserId,
          name: ctg.name,
          address: ctg.address ?? "",
          provinceCode: ctg.provinceCode,
          province: ctg.province,
          cityCode: ctg.cityCode,
          city: ctg.city,
          districtCode: ctg.districtCode,
          district: ctg.district ?? "",
          contactPerson: ctg.managerName,
          contactWhatsapp: ctg.managerWhatsapp,
          contactEmail: ctg.contactEmail,
          logoKey: ctg.logoKey,
        })
        .onConflictDoNothing({ target: contingentProfiles.ownerUserId });
    }

    // 6. Seed Default DB-Backed Document Templates (ID Card, Piagam, Surat)
    const existingTemplates = await db
      .select({ id: documentTemplates.id })
      .from(documentTemplates)
      .where(eq(documentTemplates.eventId, event.id))
      .limit(1);
    if (existingTemplates.length === 0) {
      await db
        .insert(documentTemplates)
        .values(buildDefaultTemplates(event.id, adminId));
    }
    if (secondEvent) {
      const existingSecondTemplates = await db
        .select({ id: documentTemplates.id })
        .from(documentTemplates)
        .where(eq(documentTemplates.eventId, secondEvent.id))
        .limit(1);
      if (existingSecondTemplates.length === 0) {
        await db
          .insert(documentTemplates)
          .values(buildDefaultTemplates(secondEvent.id, adminId));
      }
    }

    const sbyTeamId = teamByEmail.get("kontingen@tkd.local");
    const mlgTeamId = teamByEmail.get("malang@tkd.local");
    const sdaTeamId = teamByEmail.get("sidoarjo@tkd.local");

    // 7. Seed realistic demo tournament data if demo athletes are not yet present
    if (sbyTeamId && mlgTeamId && sdaTeamId) {
      // Ensure 4-sub-role officials exist (Coach, Ast. Coach, Official, Manajer)
      await db.execute(sql`
        insert into tournament.officials(event_id, team, name, duty, phone, doc_status) values
          (${event.id}, ${sbyTeamId}, 'Sabeum Nim Arif Rahman', 'Coach', '081230001101', 'VERIFIED'),
          (${event.id}, ${sbyTeamId}, 'Sabeum Dina Kartika', 'Ast. Coach', '081230001102', 'VERIFIED'),
          (${event.id}, ${sbyTeamId}, 'Dimas Saputra', 'Official', '081230001103', 'PENDING'),
          (${event.id}, ${sbyTeamId}, 'Manajer Kontingen Demo', 'Manajer', '081234560001', 'VERIFIED'),
          (${event.id}, ${mlgTeamId}, 'Sabeum Nim Hendra Wijaya', 'Coach', '081234560002', 'VERIFIED')
        on conflict (team, name, duty) do nothing
      `);

      const existingDemo = await db
        .select({ id: athletes.id })
        .from(athletes)
        .where(
          and(
            eq(athletes.contingentId, sbyTeamId),
            eq(athletes.fullName, "Raka Pratama"),
          ),
        )
        .limit(1);

      if (existingDemo.length === 0) {
        await db.execute(
          sql`select set_config('tkd.actor', ${panitiaId}, true), set_config('tkd.reason', 'Verifikasi data demo pendaftaran & jadwal awal', true)`,
        );

        const [invSbyBatch] = await db
          .insert(invoices)
          .values({
            invoiceNumber: "INV-ATL-270101-SBY1",
            contingentId: sbyTeamId,
            type: "ATHLETE_BATCH",
            totalAmount: 1350000,
            senderAccountInfo: "BCA - Kontingen Demo Surabaya",
            status: "APPROVED",
            verifiedByUserId: panitiaId,
            verifiedAt: new Date(),
          })
          .onConflictDoNothing({ target: invoices.invoiceNumber })
          .returning({ id: invoices.id });

        const [invMlgBatch] = await db
          .insert(invoices)
          .values({
            invoiceNumber: "INV-ATL-270101-MLG1",
            contingentId: mlgTeamId,
            type: "ATHLETE_BATCH",
            totalAmount: 900000,
            senderAccountInfo: "Mandiri - Garuda TKD Malang",
            status: "APPROVED",
            verifiedByUserId: panitiaId,
            verifiedAt: new Date(),
          })
          .onConflictDoNothing({ target: invoices.invoiceNumber })
          .returning({ id: invoices.id });

        await db
          .insert(invoices)
          .values({
            invoiceNumber: "INV-KTG-270102-SDA1",
            contingentId: sdaTeamId,
            type: "CONTINGENT_REGISTRATION",
            totalAmount: event.contingentFee,
            senderAccountInfo: "BRI - Satria Muda Sidoarjo",
            status: "WAITING_CONFIRMATION",
          })
          .onConflictDoNothing({ target: invoices.invoiceNumber });

        const insertedAthletes = await db
          .insert(athletes)
          .values([
            {
              contingentId: sbyTeamId,
              fullName: "Raka Pratama",
              gender: "M",
              birthPlace: "Surabaya",
              birthDate: "2013-05-14",
              beltRank: "Geup 2 (Merah)",
              weightKg: 44.6,
              heightCm: 158,
              docStatus: "VERIFIED",
            },
            {
              contingentId: sbyTeamId,
              fullName: "Nadia Putri Maharani",
              gender: "F",
              birthPlace: "Surabaya",
              birthDate: "2010-08-22",
              beltRank: "DAN 1 Poom",
              weightKg: 48.5,
              heightCm: 162,
              docStatus: "VERIFIED",
            },
            {
              contingentId: sbyTeamId,
              fullName: "Bagas Adi Nugroho",
              gender: "M",
              birthPlace: "Gresik",
              birthDate: "2006-03-11",
              beltRank: "DAN 1",
              weightKg: 67.2,
              heightCm: 175,
              docStatus: "VERIFIED",
            },
            {
              contingentId: sbyTeamId,
              fullName: "Citra Ayu Lestari",
              gender: "F",
              birthPlace: "Surabaya",
              birthDate: "2012-11-03",
              beltRank: "Geup 3 (Biru Strip Merah)",
              weightKg: 40.4,
              heightCm: 151,
              docStatus: "PENDING",
            },
            {
              contingentId: mlgTeamId,
              fullName: "Fajar Ramadhan",
              gender: "M",
              birthPlace: "Malang",
              birthDate: "2013-04-19",
              beltRank: "Geup 1 (Merah Strip Hitam)",
              weightKg: 44.8,
              heightCm: 159,
              docStatus: "VERIFIED",
            },
            {
              contingentId: mlgTeamId,
              fullName: "Alya Zahra Safitri",
              gender: "F",
              birthPlace: "Batu",
              birthDate: "2010-09-17",
              beltRank: "DAN 1 Poom",
              weightKg: 48.8,
              heightCm: 163,
              docStatus: "VERIFIED",
            },
            {
              contingentId: mlgTeamId,
              fullName: "Rizky Maulana",
              gender: "M",
              birthPlace: "Malang",
              birthDate: "2005-12-08",
              beltRank: "DAN 2",
              weightKg: 67.8,
              heightCm: 176,
              docStatus: "PENDING",
            },
          ])
          .returning();

        const athByName = new Map(
          insertedAthletes.map((a) => [a.fullName, a]),
        );

        const fetchClass = async (code: string) => {
          const [cls] = await db
            .select()
            .from(competitionClasses)
            .where(
              and(
                eq(competitionClasses.eventId, event.id),
                eq(competitionClasses.code, code),
              ),
            );
          return cls;
        };

        const clsCadetM45 = await fetchClass("KYORUGI-PRESTASI-CADET-M-U45");
        const clsJuniorF49 = await fetchClass("KYORUGI-PRESTASI-JUNIOR-F-U49");
        const clsSeniorM68 = await fetchClass("KYORUGI-PRESTASI-SENIOR-M-U68");
        const clsCadetF41Pemula = await fetchClass(
          "KYORUGI-PEMULA-CADET-F-U41",
        );

        if (
          clsCadetM45 &&
          clsJuniorF49 &&
          clsSeniorM68 &&
          clsCadetF41Pemula &&
          invSbyBatch &&
          invMlgBatch
        ) {
          const createEntry = async (
            contingentId: string,
            clsId: string,
            fee: number,
            status: "PAID_LOCKED" | "DRAFT",
            invoiceId: string | null,
            athleteName: string,
          ) => {
            const ath = athByName.get(athleteName)!;
            const [entry] = await db
              .insert(competitionEntries)
              .values({
                contingentId,
                competitionClassId: clsId,
                calculatedFee: fee,
                status,
                invoiceId,
              })
              .returning();
            await db.insert(competitionEntryAthletes).values({
              entryId: entry.id,
              athleteId: ath.id,
            });
            return { entry, ath };
          };

          const raka = await createEntry(
            sbyTeamId,
            clsCadetM45.id,
            clsCadetM45.feeAmount,
            "PAID_LOCKED",
            invSbyBatch.id,
            "Raka Pratama",
          );
          const fajar = await createEntry(
            mlgTeamId,
            clsCadetM45.id,
            clsCadetM45.feeAmount,
            "PAID_LOCKED",
            invMlgBatch.id,
            "Fajar Ramadhan",
          );
          const nadia = await createEntry(
            sbyTeamId,
            clsJuniorF49.id,
            clsJuniorF49.feeAmount,
            "PAID_LOCKED",
            invSbyBatch.id,
            "Nadia Putri Maharani",
          );
          const alya = await createEntry(
            mlgTeamId,
            clsJuniorF49.id,
            clsJuniorF49.feeAmount,
            "PAID_LOCKED",
            invMlgBatch.id,
            "Alya Zahra Safitri",
          );
          const bagas = await createEntry(
            sbyTeamId,
            clsSeniorM68.id,
            clsSeniorM68.feeAmount,
            "PAID_LOCKED",
            invSbyBatch.id,
            "Bagas Adi Nugroho",
          );
          const rizky = await createEntry(
            mlgTeamId,
            clsSeniorM68.id,
            clsSeniorM68.feeAmount,
            "PAID_LOCKED",
            invMlgBatch.id,
            "Rizky Maulana",
          );

          await createEntry(
            sbyTeamId,
            clsCadetF41Pemula.id,
            clsCadetF41Pemula.feeAmount,
            "DRAFT",
            null,
            "Citra Ayu Lestari",
          );

          await db.insert(weighInLogs).values([
            {
              entryId: raka.entry.id,
              athleteId: raka.ath.id,
              scheduled: "2027-02-12T11:00",
              source: "Manual · Meja A",
              measuredWeightKg: 44.5,
              result: "PASSED",
              checkedByUserId: panitiaId,
              checkedAt: new Date(),
            },
            {
              entryId: fajar.entry.id,
              athleteId: fajar.ath.id,
              scheduled: "2027-02-12T11:10",
              source: "Manual · Meja A",
              measuredWeightKg: 44.7,
              result: "PASSED",
              checkedByUserId: panitiaId,
              checkedAt: new Date(),
            },
            {
              entryId: nadia.entry.id,
              athleteId: nadia.ath.id,
              scheduled: "2027-02-12T13:30",
              source: "Jadwal Sesi",
              result: "NOT_CHECKED",
            },
            {
              entryId: alya.entry.id,
              athleteId: alya.ath.id,
              scheduled: "2027-02-12T13:40",
              source: "Jadwal Sesi",
              result: "NOT_CHECKED",
            },
          ]);

          await db.execute(
            sql`select set_config('tkd.actor', ${adminId}, true), set_config('tkd.reason', 'Publikasi hasil final & jadwal arena demo', true)`,
          );
          await db.insert(matches).values([
            {
              eventId: event.id,
              competitionClassId: clsCadetM45.id,
              arena: "A",
              matchNumber: 101,
              roundLabel: "Final",
              blueEntryId: raka.entry.id,
              redEntryId: fajar.entry.id,
              scheduled: "2027-02-13T09:00",
              source: "Seeder Demo",
              winnerCorner: "BLUE",
              scoreSummary: "2 - 1 (12-8, 7-9, 11-6)",
              published: true,
            },
            {
              eventId: event.id,
              competitionClassId: clsJuniorF49.id,
              arena: "A",
              matchNumber: 102,
              roundLabel: "Final",
              blueEntryId: nadia.entry.id,
              redEntryId: alya.entry.id,
              scheduled: "2027-02-13T09:20",
              source: "Seeder Demo",
              published: false,
            },
            {
              eventId: event.id,
              competitionClassId: clsSeniorM68.id,
              arena: "B",
              matchNumber: 201,
              roundLabel: "Final",
              blueEntryId: bagas.entry.id,
              redEntryId: rizky.entry.id,
              scheduled: "2027-02-13T09:15",
              source: "Seeder Demo",
              published: false,
            },
          ]);
        }
      }

      // Ensure static class winner snapshot exists for the published final match
      const [clsCadetM45] = await db
        .select()
        .from(competitionClasses)
        .where(
          and(
            eq(competitionClasses.eventId, event.id),
            eq(competitionClasses.code, "KYORUGI-PRESTASI-CADET-M-U45"),
          ),
        );
      if (clsCadetM45) {
        await db
          .insert(classWinners)
          .values({
            eventId: event.id,
            competitionClassId: clsCadetM45.id,
            classCodeSnapshot: clsCadetM45.code,
            classLabelSnapshot: clsCadetM45.searchLabel,
            disciplineSnapshot: clsCadetM45.discipline,
            levelSnapshot: clsCadetM45.level,
            ageCategorySnapshot: clsCadetM45.ageCategory,
            genderSnapshot: clsCadetM45.gender,
            goldAthleteName: "Raka Pratama",
            goldTeamName: "Kontingen Demo Surabaya",
            silverAthleteName: "Fajar Ramadhan",
            silverTeamName: "Garuda Taekwondo Malang",
            published: true,
            locked: true,
            publishedByUserId: panitiaId,
            publishedAt: new Date(),
            updatedByUserId: panitiaId,
          })
          .onConflictDoNothing({
            target: [classWinners.eventId, classWinners.classCodeSnapshot],
          });
      }

      // Seed welcome notification for Kontingen & Admin if notifications table is empty
      const existingNotif = await db
        .select({ id: notifications.id })
        .from(notifications)
        .limit(1);
      const ktgUserId = userByEmail.get("kontingen@tkd.local");
      if (existingNotif.length === 0 && ktgUserId) {
        await db.insert(notifications).values([
          {
            recipientUserId: ktgUserId,
            eventId: event.id,
            category: "EVENT",
            titleId: "Pendaftaran Kontingen Terverifikasi",
            titleEn: "Contingent Registration Verified",
            bodyId:
              "Kontingen Demo Surabaya telah aktif di Kejuaraan Taekwondo Championship 2027. Anda juga dapat mendaftar ke event terbuka lainnya melalui menu Pilih Event.",
            bodyEn:
              "Kontingen Demo Surabaya is active in Kejuaraan Taekwondo Championship 2027. You can also register for other open events via Choose Event.",
            href: "/dashboard",
          },
          {
            recipientRole: "ADMIN",
            eventId: event.id,
            category: "VERIFICATION",
            titleId: "1 Tagihan Kontingen Menunggu Konfirmasi",
            titleEn: "1 Contingent Invoice Awaiting Confirmation",
            bodyId:
              "Satria Muda Sidoarjo telah mengirim bukti pembayaran pendaftaran kontingen untuk diverifikasi.",
            bodyEn:
              "Satria Muda Sidoarjo submitted a contingent registration payment proof for verification.",
            href: "/admin/contingents",
          },
        ]);
      }
    }
  });

  console.log(
    "Seed selesai. Master kelas pertandingan, multi-event, profil kontingen, template DB, pemenang kelas, dan akun 3 peran (ADMIN, PANITIA, KONTINGEN) tersedia.",
  );
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
