"use server";

import bcrypt from "bcryptjs";
import { and, sql, desc, eq, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contingentProfiles, contingents, db, events, invoices, users } from "@/db";
import { clearSessionCookie, createSessionCookie } from "@/lib/auth";

import { registrationIsOpen } from "@/lib/event-registration";
import { passwordSchema, usernameSchema } from "@/lib/account-validation";

export interface ActionState {
  error?: string;
  success?: string;
}

const registerSchema = z.object({
  managerName: z.string().min(2, "Nama manajer minimal 2 karakter"),
  username: usernameSchema,
  email: z.union([z.email("Format email tidak valid"), z.literal("")]),
  managerWhatsapp: z.string().min(8, "Nomor WhatsApp wajib diisi"),
  password: passwordSchema,
  district: z.string().trim().min(2, "Kecamatan wajib diisi"),
  contingentName: z.string().min(3, "Nama kontingen/dojang minimal 3 karakter"),
  city: z.string().min(2, "Kota/Kabupaten wajib diisi"),
  province: z.string().min(2, "Provinsi wajib diisi"),
});

export async function registerContingentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    managerName: formData.get("managerName"),
    username: formData.get("username"),
    district: formData.get("district"),
    email: String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
    managerWhatsapp: formData.get("managerWhatsapp"),
    password: formData.get("password"),
    contingentName: formData.get("contingentName"),
    city: formData.get("city"),
    province: formData.get("province"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Input tidak valid" };
  }

  const data = parsed.data;

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.username, data.username), data.email ? eq(users.email, data.email) : undefined));

  if (existing) {
    return { error: "Username atau email sudah terdaftar. Silakan masuk." };
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  const result = await db.transaction(async (db) => {
    const [activeEvent] = await db.select().from(events).where(
      and(sql`${events.id}::text = ${String(formData.get("eventId") ?? "")}`, registrationIsOpen),
    ).for("update");
    if (!activeEvent) return { error: "Event sedang tidak membuka pendaftaran." };

    const [newUser] = await db
      .insert(users)
      .values({
        username: data.username,
        name: data.managerName,
        email: data.email || null,
        phone: data.managerWhatsapp,
        passwordHash,
        role: "KONTINGEN",
      })
      .onConflictDoNothing()
      .returning();
    if (!newUser) return { error: "Username atau email sudah terdaftar. Silakan masuk." };

    await db.execute(sql`select set_config('tkd.actor',${newUser.id},true)`);
    await db.insert(contingentProfiles).values({
      ownerUserId: newUser.id,
      name: data.contingentName,
      province: data.province,
      city: data.city,
      district: data.district,
      contactPerson: data.managerName,
      contactWhatsapp: data.managerWhatsapp,
      contactEmail: data.email || null,
    });
    const [newContingent] = await db
      .insert(contingents)
      .values({
        eventId: activeEvent.id,
        ownerUserId: newUser.id,
        name: data.contingentName,
        city: data.city,
        district: data.district,
        contactEmail: data.email || null,
        province: data.province,
        managerName: data.managerName,
        managerWhatsapp: data.managerWhatsapp,
        status: "LOCKED",
      })
      .returning();

    // Otomatis buat tagihan Tahap 1: Pendaftaran Kontingen (Lock Gate)
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    await db.insert(invoices).values({
      invoiceNumber: `INV-KTG-${Date.now().toString().slice(-6)}-${suffix}`,
      contingentId: newContingent.id,
      type: "CONTINGENT_REGISTRATION",
      totalAmount: activeEvent.contingentFee,
      status: "UNPAID",
    });

    return { newUser, newContingent };
  });
  if ("error" in result) return { error: result.error };
  const { newUser, newContingent } = result;
  await createSessionCookie({
    userId: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: "KONTINGEN",
    contingentId: newContingent.id,
  }, passwordHash);

  redirect("/dashboard");
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!username || !password || Buffer.byteLength(password, "utf8") > 72) {
    return { error: "Periksa username dan kata sandi." };
  }

  const [user] = await db.select().from(users).where(eq(users.username, username));
  if (!user || user.suspended) {
    return { error: "Username atau kata sandi salah." };
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return { error: "Username atau kata sandi salah." };
  }

  let contingentId: string | undefined;
  if (user.role === "KONTINGEN") {
    const [ctg] = await db
      .select({ id: contingents.id })
      .from(contingents)
      .where(eq(contingents.ownerUserId, user.id))
      .orderBy(desc(contingents.createdAt), contingents.id)
      .limit(1);
    contingentId = ctg?.id;
  }

  await db.execute(
    sql`insert into tournament.history(actor,action) values(${user.id},'LOGIN')`,
  );
  await createSessionCookie({
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    contingentId,
  }, user.passwordHash, formData.has("remember"));

  if (user.role === "KONTINGEN") {
    redirect("/dashboard");
  }
  redirect("/admin");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
