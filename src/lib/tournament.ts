import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { SessionPayload } from "./auth";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export function allowed(role: SessionPayload["role"], task: string) {
  if (task === "override") return role === "SUPER_ADMIN";
  if (task === "vote") return role === "KONTINGEN";
  if (["manage", "approve", "export"].includes(task))
    return role === "ADMIN" || role === "SUPER_ADMIN";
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
    await tx.execute(
      sql`select set_config('tkd.actor',${user.userId},true), set_config('tkd.reason',${reason},true)`,
    );
    return run(tx);
  });
}
export function canAmend(locked: boolean, role: string, reason: string) {
  return !locked || (role === "SUPER_ADMIN" && !!reason.trim());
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
