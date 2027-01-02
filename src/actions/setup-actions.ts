"use server";

import {
  change,
  check,
  validDay,
} from "@/lib/tournament";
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
import { competitionClasses, db, events, passwordResetTokens, users } from "@/db";
import { resolveVenueRegion } from "@/lib/regions";
import { requireStaffSession } from "@/lib/auth";

import { passwordSchema, usernameSchema } from "@/lib/account-validation";

const value = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim();

export async function saveEventAction(form: FormData) {
  const user = await requireStaffSession(["ADMIN"]);
  const id = value(form, "id");
  const codes = [value(form, "provinceCode"), value(form, "cityCode"), value(form, "districtCode")] as const;
  const region = !id || codes.some(Boolean) ? await resolveVenueRegion(...codes).catch(() => null) : null;
  if ((!id || codes.some(Boolean)) && !region) {
    const query = new URLSearchParams({ event: id || "new", error: "Pilih provinsi, kota/kabupaten, dan kecamatan yang valid." });
    redirect(`/admin/setup?${query}`);
  }
  const savedId = await change(user, form, async (db) => {
    check(form.has("confirm"), "Konfirmasi pengaturan event.");
    const data = {
      ...region,
      finalDay: value(form, "finalDay"),
      endDate: value(form, "finalDay"),
      startDate: value(form, "startDate"),
      registrationStartDate: value(form, "registrationStartDate"),
      registrationEndDate: value(form, "registrationEndDate"),
      zone: value(form, "zone"),
      cutoff: value(form, "cutoff"),
      allowExceptions: form.has("allowExceptions"),
      enableConditionalClassFee: form.has("enableConditionalClassFee"),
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
    };
    if (
      Object.values(data).some((v) => typeof v === "string" && !v) ||
      !Number.isFinite(data.contingentFee) ||
      !Number.isFinite(data.revisionFee)
    )
      return;
    check(
      [data.finalDay, data.startDate, data.registrationStartDate, data.registrationEndDate].every(validDay) &&
        data.startDate <= data.endDate &&
        data.registrationStartDate <= data.registrationEndDate &&
        data.registrationEndDate <= data.endDate &&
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
    const [saved] = id
      ? await db.update(events).set(data).where(eq(events.id, id)).returning({ id: events.id })
      : await db.insert(events).values({ ...data, status: "DRAFT", registrationOpen: false }).returning({ id: events.id });
    revalidatePath("/admin/setup");
    revalidatePath("/");
    return saved?.id;
  });
  if (savedId) redirect(`/admin/setup?event=${savedId}&view=documents`);
}

export async function saveClassAction(form: FormData) {
  const user = await requireStaffSession(["ADMIN"]);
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
  const user = await requireStaffSession(["ADMIN"]);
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
  const user = await requireStaffSession(["ADMIN"]);
  await change(user, form, async (db) => {
    const id = value(form, "id"),
      name = value(form, "name"),
      email = value(form, "email").toLowerCase() || null,
      phone = value(form, "phone") || null;
    if (form.has("statusOnly")) {
      const status = z.enum(["activate", "suspend"]).parse(value(form, "statusOnly"));
      check(id && id !== user.userId, "Status akun sendiri tidak dapat diubah.");
      await db.update(users).set({ suspended: status === "suspend" }).where(eq(users.id, id));
      revalidatePath("/admin/users");
      return;
    }
    const username = usernameSchema.parse(form.get("username"));
    const role = z.enum(userRoleEnum.enumValues).parse(value(form, "role"));
    const password = String(form.get("password") ?? "");
    const [existing] = id
      ? await db.select().from(users).where(eq(users.id, id))
      : [];
    check(
      name &&
        (!email || z.email().safeParse(email).success) &&
        (!password ? !!id : passwordSchema.safeParse(password).success) &&
        (id !== user.userId || role === "ADMIN") &&
        (existing?.role === "KONTINGEN") === (role === "KONTINGEN"),
      "Periksa email, peran dan kata sandi.",
    );
    if (id) {
      const update: {
        name: string;
        username: string;
        email: string | null;
        phone: string | null;
        role: typeof role;
        passwordHash?: string;
        suspended: boolean;
      } = {
        name,
        username,
        email,
        phone,
        role,
        suspended: !!existing?.suspended && !form.has("activate"),
      };
      if (password) update.passwordHash = await bcrypt.hash(password, 10);
      await db.update(users).set(update).where(eq(users.id, id));
      if (password || email !== existing?.email) {
        await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, id));
      }
    } else {
      if (password.length < 8) return;
      await db.insert(users).values({
        name,
        username,
        email,
        phone,
        role,
        passwordHash: await bcrypt.hash(password, 10),
      });
    }
    revalidatePath("/admin/users");
  });
}
