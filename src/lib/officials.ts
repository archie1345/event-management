export const OFFICIAL_DUTIES = [
  "Coach",
  "Ast. Coach",
  "Official",
  "Manajer",
] as const;

const OLD_DUTIES: Record<string, string> = {
  Pelatih: "Coach",
  "Head Coach": "Coach",
  Ofisial: "Official",
};

export const normalDuty = (duty: string) => OLD_DUTIES[duty] ?? duty;

/** Coach wajib melampirkan lisensi; official dan manajer cukup pas foto. */
export const needsLicence = (duty: string) =>
  normalDuty(duty) === "Coach" || duty === "Ast. Coach";

/** Kode pendek untuk ditampilkan; id lengkap tetap dipakai di data. */
export const athleteCode = (id: string) =>
  `ATL-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
