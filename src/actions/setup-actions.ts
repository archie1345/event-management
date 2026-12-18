"use server";

import { change, check, validDay } from "@/lib/tournament";
import { z } from "zod";
import { sql } from "drizzle-orm";
import {
  userRoleEnum,
  disciplineEnum,
  levelEnum,
  ageCategoryEnum,
  classGenderEnum,
  teamTypeEnum,
  pricingUnitEnum,
} from "@/db";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { competitionClasses, db, events, users } from "@/db";
import { requireStaffSession } from "@/lib/auth";

const value = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();

export async function saveEventAction(form: FormData) {
  const user = await requireStaffSession(["SUPER_ADMIN", "ADMIN"]);
  await change(user, form, async (db) => {
    const id = value(form, "id");
    check(form.has("confirm"), "Konfirmasi pengaturan event.");
    const data = {
      finalDay: value(form, "finalDay"),
      zone: value(form, "zone"),
      cutoff: value(form, "cutoff"),
      suTransferOnly: form.get("transferPolicy") === "su",
      allowExceptions: form.has("allowExceptions"),
      name: value(form, "name"),
      slug: value(form, "slug"),
      location: value(form, "location"),
      bankName: value(form, "bankName"),
      bankAccountNumber: value(form, "bankAccountNumber"),
      bankAccountHolder: value(form, "bankAccountHolder"),
      eventDateLabel: value(form, "eventDateLabel"),
      activeBatchName: value(form, "activeBatchName"),
      contingentFee: Number(form.get("contingentFee")),
      revisionFee: Number(form.get("revisionFee")),
      registrationOpen: form.get("registrationOpen") === "on",
    };
    if (
      Object.values(data).some((v) => typeof v === "string" && !v) ||
      !Number.isFinite(data.contingentFee) ||
      !Number.isFinite(data.revisionFee)
    )
      return;
    check(
      validDay(data.finalDay) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(data.cutoff) &&
        Intl.supportedValuesOf("timeZone").includes(data.zone),
      "Tanggal, zona waktu, atau jam salah.",
    );
    check(
      [data.revisionFee, data.contingentFee].every(
        (n) => Number.isInteger(n) && n >= 0,
      ),
      "Biaya tidak valid",
    );
    if (id) await db.update(events).set(data).where(eq(events.id, id));
    else await db.insert(events).values(data);
    revalidatePath("/admin/setup");
    revalidatePath("/");
  });
}

export async function saveClassAction(form: FormData) {
  const user = await requireStaffSession(["SUPER_ADMIN", "ADMIN"]);
  await change(user, form, async (db) => {
    const id = value(form, "id");
    const feeAmount = Number(form.get("feeAmount"));
    if (!Number.isInteger(feeAmount) || feeAmount < 0) return;
    if (!id) {
      const optional = z.preprocess(
        (x) => (x === "" ? null : x),
        z.coerce.number().int().positive().nullable(),
      );
      const data = z
        .object({
          eventId: z.uuid(),
          code: z.string().trim().min(1),
          searchLabel: z.string().trim().min(1),
          discipline: z.enum(disciplineEnum.enumValues),
          gender: z.enum(classGenderEnum.enumValues),
          level: z.enum(levelEnum.enumValues),
          ageCategory: z.enum(ageCategoryEnum.enumValues),
          teamType: z.enum(teamTypeEnum.enumValues),
          pricingUnit: z.enum(pricingUnitEnum.enumValues),
          minWeightKg: optional,
          maxWeightKg: optional,
          count: z.coerce.number().int().min(1).max(20),
        })
        .parse(Object.fromEntries(form));
      const { count, ...fields } = data;
      check(
        (!data.minWeightKg ||
          !data.maxWeightKg ||
          data.minWeightKg < data.maxWeightKg) &&
          (data.teamType === "INDIVIDUAL"
            ? count === 1
            : data.teamType === "PAIR"
              ? count === 2
              : count >= 2) &&
          (data.discipline !== "KYORUGI" || count === 1),
        "Periksa batas kelas dan jumlah atlet.",
      );
      await db.insert(competitionClasses).values({
        ...fields,
        minAthletes: count,
        maxAthletes: count,
        feeAmount,
        weightLabel:
          data.discipline === "KYORUGI"
            ? data.gender +
              (data.maxWeightKg
                ? "-" + data.maxWeightKg
                : "+" + (data.minWeightKg ?? 0)) +
              " kg"
            : null,
      });
      revalidatePath("/admin/classes");
      revalidatePath("/admin/weigh-in/schedule");
      revalidatePath("/dashboard/entries");
      return;
    }
    await db
      .update(competitionClasses)
      .set({
        feeAmount,
        isActive: form.get("isActive") === "on",
      })
      .where(sql`${competitionClasses.id}=${id} and ${competitionClasses.eventId}=${value(form, "eventId")}`);
    revalidatePath("/admin/classes");
    revalidatePath("/dashboard/entries");
  });
}

export async function saveClassWeighScheduleAction(form: FormData) {
  const user = await requireStaffSession(["SUPER_ADMIN", "ADMIN"]);
  const event = value(form, "eventId");
  const query = new URLSearchParams({ event, q: value(form, "q"), page: value(form, "page") });
  try {
    await change(user, form, async (tx) => {
      const date = value(form, "weighInScheduleAt");
      check(!date || (validDay(date.slice(0, 10)) && /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(date)), "Periksa tanggal dan waktu.");
      const result = await tx.execute(sql`
        update competition_classes c
        set weigh_in_schedule_at = ${date || null}::timestamp at time zone e.zone,
            weigh_in_session_label = ${value(form, "weighInSessionLabel") || null}
        from events e where c.id=${value(form, "id")} and c.event_id=e.id and e.id=${event}
      `);
      check(result.rowCount, "Kelas tidak ditemukan.");
    });
    query.set("ok", "1");
    revalidatePath("/admin/weigh-in/schedule");
    revalidatePath("/admin/weigh-in");
    revalidatePath("/dashboard/entries");
  } catch {
    query.set("error", "1");
  }
  redirect(`/admin/weigh-in/schedule?${query}`);
}

export async function saveUserAction(form: FormData) {
  const user = await requireStaffSession(["SUPER_ADMIN"]);
  await change(user, form, async (db) => {
    const id = value(form, "id"),
      name = value(form, "name"),
      email = value(form, "email").toLowerCase();
    const role = z.enum(userRoleEnum.enumValues).parse(value(form, "role"));
    const password = String(form.get("password") ?? "");
    const [existing] = id
      ? await db.select().from(users).where(eq(users.id, id))
      : [];
    check(
      name &&
        z.email().safeParse(email).success &&
        (!password || password.length >= 8) &&
        (id !== user.userId || role === "SUPER_ADMIN") &&
        (existing?.role === "KONTINGEN") === (role === "KONTINGEN"),
      "Periksa email, peran dan kata sandi.",
    );
    if (id) {
      const update: {
        name: string;
        email: string;
        role: typeof role;
        passwordHash?: string;
        suspended: boolean;
      } = {
        name,
        email,
        role,
        suspended: !!existing?.suspended && !form.has("activate"),
      };
      if (password) update.passwordHash = await bcrypt.hash(password, 10);
      await db.update(users).set(update).where(eq(users.id, id));
    } else {
      if (password.length < 8) return;
      await db.insert(users).values({
        name,
        email,
        role,
        passwordHash: await bcrypt.hash(password, 10),
      });
    }
    revalidatePath("/admin/users");
  });
}
