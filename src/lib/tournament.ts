import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { SessionPayload } from "./auth";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type TransferPolicy = "BOTH_TEAMS" | "ORGANIZER";

export function normalizeTransferPolicy(
  policy?: string | null,
  legacyOrganizerOnly?: boolean | null,
): TransferPolicy {
  if (
    policy === "ORGANIZER" ||
    policy === "organizer" ||
    policy === "SU_ONLY" ||
    policy === "su" ||
    legacyOrganizerOnly
  )
    return "ORGANIZER";
  return "BOTH_TEAMS";
}

export function userError(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const cause = (err as { cause?: { code?: string; message?: string } }).cause;
    if (cause?.code === "P0001" && cause.message) {
      return cause.message.slice(0, 240);
    }
    const direct = err as { code?: string; message?: string };
    if (direct.code === "P0001" && direct.message) {
      return direct.message.slice(0, 240);
    }
  }
  if (
    err instanceof Error &&
    !err.message.startsWith("Failed query") &&
    !err.message.includes("select ") &&
    !err.message.includes("insert into ") &&
    !err.message.includes("update ")
  ) {
    return err.message.slice(0, 240);
  }
  return fallback;
}

export function allowed(role: SessionPayload["role"], task: string) {
  if (task === "override") return role === "ADMIN";
  if (task === "vote") return role === "KONTINGEN";
  if (["manage", "approve", "export"].includes(task))
    return role === "ADMIN";
  return (
    role !== "KONTINGEN" &&
    [
      "view",
      "match",
      "score",
      "transfer",
      "weigh",
      "import",
      "edit",
      "verify",
    ].includes(task)
  );
}
export function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export function change<T>(
  user: SessionPayload,
  form: FormData,
  run: (tx: Tx) => Promise<T>,
) {
  const reason = String(form.get("reason") ?? "").trim();
  return db.transaction(async (tx) => {
    const current = await tx.execute(
      sql`select role from users where id=${user.userId} and not suspended for share`,
    );
    check(current.rows[0]?.role === user.role, "Sesi berubah. Masuk ulang.");
    if (user.impersonatorId) {
      const admin = await tx.execute(sql`select id from users where id=${user.impersonatorId} and role='ADMIN' and not suspended for share`);
      check(admin.rowCount, "Sesi penyamaran berakhir.");
    }
    await tx.execute(
      sql`select set_config('tkd.actor',${user.userId},true), set_config('tkd.reason',${reason},true), set_config('tkd.impersonator',${user.impersonatorId ?? ''},true)`,
    );
    return run(tx);
  });
}
export function canAmend(locked: boolean, role: string, reason: string) {
  return !locked || (role === "ADMIN" && !!reason.trim());
}
export function vote(
  status: string,
  side: "incoming" | "outgoing",
  previous: boolean | null,
  other: boolean | null,
  approve: boolean,
) {
  check(status === "PENDING" && previous === null, "Keputusan sudah tercatat.");
  return {
    [side]: approve,
    status:
      !approve || other === false ? "DISPUTED" : other ? "APPROVED" : "PENDING",
  };
}
export function validDay(day: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}
