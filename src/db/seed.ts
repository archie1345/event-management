import "dotenv/config";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import {
  competitionClasses,
  contingents,
  db as database,
  events,
  users,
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
    maleWeights: number[]; // upper limits, last item can be positive for Over (+)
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

  // 1. Poomsae Recognized (Prestasi & Pemula)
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
      // Individual M & F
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

      // Pair & Beregu untuk Prestasi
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

  // 2. Poomsae Freestyle (Under 17 & Over 17: Individual M/F, Pair, Mixed Team 5 Atlet)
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

async function seed() {
  console.log("Seeding Taekwondo Event Management database...");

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
        tournament.published_sides, tournament.drafts, tournament.history,
        tournament.transfers, tournament.membership, tournament.roster,
        tournament.people, tournament.officials, matches, weigh_in_logs,
        revision_requests, competition_entry_athletes, competition_entries,
        invoices, athletes, contingents, competition_classes, events, users
        restart identity`);
    }

    // 1. Upsert Active Event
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
          location: "GOR Utama Jawa Timur",
          bankName: "BCA",
          bankAccountNumber: "1234567890",
          bankAccountHolder: "PANITIA TAEKWONDO CHAMPIONSHIP",
          contingentFee: 250000,
          revisionFee: 75000,
          activeBatchName: "Batch 1 (Dibuka 25 Des)",
          registrationOpen: true,
          finalDay: "2027-02-15",
          eventDateLabel: "13 - 15 Februari 2027",
        })
        .returning();
    }

    // 2. Seed accounts without changing existing credentials or team status.
    const defaultPasswordHash = await bcrypt.hash("panitia123", 10);
    const accounts = [
      {
        name: "Super Admin Kejuaraan",
        email: "admin@tkd.local",
        role: "SUPER_ADMIN" as const,
      },
      {
        name: "Admin Event",
        email: "event@tkd.local",
        role: "ADMIN" as const,
      },
      {
        name: "Panitia",
        email: "panitia@tkd.local",
        role: "PANITIA" as const,
      },
      {
        name: "Manajer Kontingen Demo",
        email: "kontingen@tkd.local",
        role: "KONTINGEN" as const,
      },
    ];

    for (const account of accounts) {
      const [created] = await db
        .insert(users)
        .values({
          ...account,
          passwordHash: defaultPasswordHash,
        })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });

      if (created && account.role === "KONTINGEN") {
        await db.insert(contingents).values({
          eventId: event.id,
          ownerUserId: created.id,
          name: "Kontingen Demo Surabaya",
          city: "Surabaya",
          province: "Jawa Timur",
          managerName: account.name,
          managerWhatsapp: "080000000000",
          status: "UNLOCKED",
          unlockedAt: new Date(),
        });
      }
    }

    // 3. Seed Competition Classes (Kyorugi + Poomsae Recognized + Poomsae Freestyle)
    const allClasses = [...buildKyorugiClasses(), ...buildPoomsaeClasses()];
    await db
      .insert(competitionClasses)
      .values(allClasses.map((cls) => ({ ...cls, eventId: event.id })))
      .onConflictDoNothing({ target: competitionClasses.code });
  });
  console.log(
    "Seed selesai. Event, kelas, dan akun demo untuk empat peran tersedia.",
  );
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
