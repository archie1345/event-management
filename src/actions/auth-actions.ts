"use server";

import bcrypt from "bcryptjs";
import { and, sql, desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contingents, db, events, invoices, users } from "@/db";
import { clearSessionCookie, createSessionCookie } from "@/lib/auth";

export interface ActionState {
  error?: string;
  success?: string;
}

const registerSchema = z.object({
  managerName: z.string().min(2, "Nama manajer minimal 2 karakter"),
  email: z.string().email("Format email tidak valid"),
  managerWhatsapp: z.string().min(8, "Nomor WhatsApp wajib diisi"),
  password: z.string().min(6, "Password minimal 6 karakter"),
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
    .where(eq(users.email, data.email));

  if (existing) {
    return { error: "Email tersebut sudah terdaftar. Silakan login." };
  }

  const [activeEvent] = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.registrationOpen, true),
        sql`coalesce(tournament.deadline(events)>now(),true)`,
      ),
    )
    .orderBy(desc(events.createdAt))
    .limit(1);
  if (!activeEvent) {
    return {
      error: "Belum ada event yang membuka pendaftaran.",
    };
  }
  if (!activeEvent.registrationOpen) {
    return { error: "Pendaftaran saat ini sedang ditutup oleh panitia." };
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  const { newUser, newContingent } = await db.transaction(async (db) => {
    const [newUser] = await db
      .insert(users)
      .values({
        name: data.managerName,
        email: data.email,
        phone: data.managerWhatsapp,
        passwordHash,
        role: "KONTINGEN",
      })
      .returning();

    await db.execute(sql`select set_config('tkd.actor',${newUser.id},true)`);
    const [newContingent] = await db
      .insert(contingents)
      .values({
        eventId: activeEvent.id,
        ownerUserId: newUser.id,
        name: data.contingentName,
        city: data.city,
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
  await createSessionCookie({
    userId: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: "KONTINGEN",
    contingentId: newContingent.id,
  });

  redirect("/dashboard");
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email dan password wajib diisi." };
  }

  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (!user || user.suspended) {
    return { error: "Email atau password salah." };
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return { error: "Email atau password salah." };
  }

  let contingentId: string | undefined;
  if (user.role === "KONTINGEN") {
    const [ctg] = await db
      .select({ id: contingents.id })
      .from(contingents)
      .where(eq(contingents.ownerUserId, user.id));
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
  });

  if (user.role === "KONTINGEN") {
    redirect("/dashboard");
  }
  redirect("/admin");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/login");
}
