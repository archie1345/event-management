"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { competitionClasses, db, events, users } from "@/db";
import { requireStaffSession } from "@/lib/auth";

const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

export async function saveEventAction(form: FormData) {
  await requireStaffSession(["SUPER_ADMIN"]);
  const id = value(form, "id");
  const data = {
    name: value(form, "name"), slug: value(form, "slug"), location: value(form, "location"),
    bankName: value(form, "bankName"), bankAccountNumber: value(form, "bankAccountNumber"),
    bankAccountHolder: value(form, "bankAccountHolder"), eventDateLabel: value(form, "eventDateLabel"),
    activeBatchName: value(form, "activeBatchName"), contingentFee: Number(form.get("contingentFee")),
    revisionFee: Number(form.get("revisionFee")), registrationOpen: form.get("registrationOpen") === "on",
  };
  if (Object.values(data).some((v) => typeof v === "string" && !v) || !Number.isFinite(data.contingentFee) || !Number.isFinite(data.revisionFee)) return;
  if (id) await db.update(events).set(data).where(eq(events.id, id));
  else await db.insert(events).values(data);
  revalidatePath("/admin/setup"); revalidatePath("/");
}

export async function saveClassAction(form: FormData) {
  await requireStaffSession(["SUPER_ADMIN"]);
  const id = value(form, "id");
  const feeAmount = Number(form.get("feeAmount"));
  if (!id || !Number.isInteger(feeAmount) || feeAmount < 0) return;
  const rawDate = value(form, "weighInScheduleAt");
  const schedule = rawDate ? new Date(rawDate) : null;
  if (schedule && Number.isNaN(schedule.getTime())) return;
  await db.update(competitionClasses).set({
    feeAmount,
    weighInScheduleAt: schedule,
    weighInSessionLabel: value(form, "weighInSessionLabel") || null,
    isActive: form.get("isActive") === "on",
  }).where(eq(competitionClasses.id, id));
  revalidatePath("/admin/setup"); revalidatePath("/admin/weigh-in");
}

export async function saveUserAction(form: FormData) {
  await requireStaffSession(["SUPER_ADMIN"]);
  const id = value(form, "id"), name = value(form, "name"), email = value(form, "email").toLowerCase();
  const role = value(form, "role") as "SUPER_ADMIN" | "ADMIN_VERIFIKASI" | "PETUGAS_TIMBANG" | "OPERATOR" | "KONTINGEN";
  const password = value(form, "password");
  if (!name || !email || !["SUPER_ADMIN", "ADMIN_VERIFIKASI", "PETUGAS_TIMBANG", "OPERATOR", "KONTINGEN"].includes(role)) return;
  if (id) {
    const update: {name: string; email: string; role: typeof role; passwordHash?: string} = { name, email, role };
    if (password) update.passwordHash = await bcrypt.hash(password, 10);
    await db.update(users).set(update).where(eq(users.id, id));
  } else {
    if (password.length < 8) return;
    await db.insert(users).values({ name, email, role, passwordHash: await bcrypt.hash(password, 10) });
  }
  revalidatePath("/admin/users");
}
