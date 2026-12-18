export interface CompetitionClassDTO {
  id: string;
  code: string;
  searchLabel: string;
  discipline: "KYORUGI" | "POOMSAE_RECOGNIZED" | "POOMSAE_FREESTYLE";
  level: "PRESTASI" | "PEMULA";
  ageCategory:
    | "PRA_CADET"
    | "CADET"
    | "JUNIOR"
    | "SENIOR"
    | "UNDER_17"
    | "OVER_17"
    | "OPEN";
  gender: "M" | "F" | "MIXED";
  teamType: "INDIVIDUAL" | "PAIR" | "TEAM";
  minAthletes: number;
  maxAthletes: number;
  minBirthYear: number | null;
  maxBirthYear: number | null;
  minWeightKg: number | null;
  maxWeightKg: number | null;
  weightLabel: string | null;
  feeAmount: number;
  pricingUnit: "PER_ENTRY" | "PER_ATHLETE";
  weighInSessionLabel: string | null;
}

export interface AthleteSummaryDTO {
  id: string;
  fullName: string;
  gender: "M" | "F";
  birthDate: string;
  weightKg: number;
  beltRank: string;
  docStatus: "INCOMPLETE" | "PENDING" | "VERIFIED" | "REJECTED";
}

export const BELT_RANKS = [
  "Geup 10 (Putih)",
  "Geup 9 (Kuning)",
  "Geup 8 (Kuning Strip Hijau)",
  "Geup 7 (Hijau)",
  "Geup 6 (Hijau Strip Biru)",
  "Geup 5 (Biru)",
  "Geup 4 (Biru Strip Merah)",
  "Geup 3 (Merah)",
  "Geup 2 (Merah Strip Hitam 1)",
  "Geup 1 (Merah Strip Hitam 2)",
  "DAN 1 / POOM 1",
  "DAN 2 / POOM 2",
  "DAN 3 / POOM 3",
  "DAN 4+",
] as const;

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getBirthYear(birthDate: string): number {
  const year = Number(birthDate.slice(0, 4));
  return Number.isFinite(year) ? year : 0;
}

export function detectAgeGroupLabel(birthDate: string, eventYear = 2026): string {
  const birthYear = getBirthYear(birthDate);
  if (!birthYear) return "Tidak diketahui";
  const age = eventYear - birthYear;
  if (age <= 11) return `Pra-Cadet (${age} thn)`;
  if (age <= 14) return `Cadet (${age} thn)`;
  if (age <= 17) return `Junior (${age} thn)`;
  return `Senior (${age} thn)`;
}

/**
 * Checks whether a single athlete or group of athletes is eligible for a CompetitionClass
 * based on birth year and gender rules.
 */
export function checkClassEligibility(
  cls: CompetitionClassDTO,
  selectedAthletes: AthleteSummaryDTO[]
): { eligible: boolean; weightMatch: boolean; reason?: string } {
  if (selectedAthletes.length === 0) {
    return { eligible: true, weightMatch: true };
  }

  for (const ath of selectedAthletes) {
    const birthYear = getBirthYear(ath.birthDate);
    if (cls.minBirthYear !== null && birthYear < cls.minBirthYear) {
      return {
        eligible: false,
        weightMatch: false,
        reason: `${ath.fullName} lahir ${birthYear} (minimal kelahiran ${cls.minBirthYear})`,
      };
    }
    if (cls.maxBirthYear !== null && birthYear > cls.maxBirthYear) {
      return {
        eligible: false,
        weightMatch: false,
        reason: `${ath.fullName} lahir ${birthYear} (maksimal kelahiran ${cls.maxBirthYear})`,
      };
    }

    if (cls.gender !== "MIXED" && ath.gender !== cls.gender) {
      return {
        eligible: false,
        weightMatch: false,
        reason: `Kelas khusus ${cls.gender === "M" ? "Putra (M)" : "Putri (F)"}`,
      };
    }
  }

  // Pair Mixed check when 2 athletes are already selected
  if (
    cls.teamType === "PAIR" &&
    cls.gender === "MIXED" &&
    selectedAthletes.length === 2
  ) {
    const genders = new Set(selectedAthletes.map((a) => a.gender));
    if (genders.size !== 2) {
      return {
        eligible: false,
        weightMatch: false,
        reason: "Pair Mixed wajib 1 Putra & 1 Putri",
      };
    }
  }

  // Weight range hint for Kyorugi individual
  let weightMatch = true;
  if (cls.discipline === "KYORUGI" && selectedAthletes.length === 1) {
    const w = selectedAthletes[0].weightKg;
    if (cls.minWeightKg !== null && w <= cls.minWeightKg) {
      weightMatch = false;
    }
    if (cls.maxWeightKg !== null && w > cls.maxWeightKg) {
      weightMatch = false;
    }
  }

  return { eligible: true, weightMatch };
}

/**
 * Multi-token smart search matcher so queries like:
 * - "kyorugi prestasi cadet M-45"
 * - "poomsae freestyle pair"
 * - "pemula putri 37"
 * immediately match without clicking 5 nested dropdowns.
 */
export function matchCompetitionClassQuery(
  cls: CompetitionClassDTO,
  rawQuery: string
): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;

  const genderAliases =
    cls.gender === "M"
      ? "m putra male"
      : cls.gender === "F"
      ? "f putri female"
      : "mixed campuran pair beregu";

  const disciplineAliases =
    cls.discipline === "KYORUGI"
      ? "kyorugi tarung fight"
      : cls.discipline === "POOMSAE_RECOGNIZED"
      ? "poomsae recognized jurus"
      : "poomsae freestyle bebas";

  const haystack = [
    cls.code,
    cls.searchLabel,
    disciplineAliases,
    cls.level,
    cls.ageCategory.replace("_", "-"),
    cls.ageCategory.replace("_", " "),
    genderAliases,
    cls.teamType,
    cls.weightLabel ?? "",
  ]
    .join(" ")
    .toLowerCase();

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return tokens.every((tok) => haystack.includes(tok));
}

export function calculateEntryFee(
  cls: CompetitionClassDTO,
  athleteCount: number
): number {
  if (cls.pricingUnit === "PER_ATHLETE") {
    return cls.feeAmount * Math.max(athleteCount, cls.minAthletes);
  }
  return cls.feeAmount;
}
