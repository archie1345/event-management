"use server";

import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, passwordResetTokens, users } from "@/db";
import { passwordSchema } from "@/lib/account-validation";
import { clearSessionCookie } from "@/lib/auth";
import { resetMailer } from "@/lib/reset-mail";
import type { ActionState } from "./auth-actions";

const tokenSchema = z.string().regex(/^[\da-f]{64}$/);
const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function requestPasswordReset(
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const email = z.email().safeParse(
    String(form.get("email") ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!email.success) return { error: "Masukkan alamat email yang valid." };

  const send = resetMailer();
  if (!send)
    return { error: "Pemulihan lewat email belum tersedia. Hubungi admin." };

  const result = {
    success: "Jika email terdaftar, tautan pemulihan akan dikirim.",
  };
  const token = randomBytes(32).toString("hex");
  const digest = tokenHash(token);
  const recipient = await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.email, email.data), eq(users.suspended, false)))
      .for("update");
    if (!user?.email) return null;

    const [recent] = await tx
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.userId, user.id),
          gt(passwordResetTokens.createdAt, sql`now() - interval '2 minutes'`),
        ),
      )
      .limit(1);
    if (recent) return null;

    await tx.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: digest,
      expiresAt: new Date(Date.now() + 30 * 60_000),
    });
    return user.email;
  });
  if (!recipient) return result;

  after(async () => {
    try {
      await send(recipient, token);
    } catch {
      await db
        .delete(passwordResetTokens)
        .where(eq(passwordResetTokens.tokenHash, digest));
      console.error(
        "Joonbi password reset email delivery failed. Check Gmail SMTP configuration.",
      );
    }
  });
  return result;
}

export async function resetPassword(
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const token = tokenSchema.safeParse(form.get("token"));
  const password = passwordSchema.safeParse(form.get("password"));
  const invalidLink = {
    error: "Tautan pemulihan tidak valid atau sudah kedaluwarsa.",
  };
  if (!token.success) return invalidLink;
  if (!password.success) return { error: password.error.issues[0].message };
  if (form.get("confirmPassword") !== password.data)
    return { error: "Konfirmasi kata sandi tidak cocok." };

  const [request] = await db
    .select({ userId: passwordResetTokens.userId })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash(token.data)),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, sql`now()`),
      ),
    );
  if (!request) return invalidLink;

  const passwordHash = await bcrypt.hash(password.data, 10);
  const saved = await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, request.userId), eq(users.suspended, false)))
      .for("update");
    if (!user) return false;

    const [used] = await tx
      .update(passwordResetTokens)
      .set({ usedAt: sql`now()` })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash(token.data)),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, sql`now()`),
        ),
      )
      .returning({ id: passwordResetTokens.id });
    if (!used) return false;

    await tx.execute(sql`select set_config('tkd.actor',${user.id},true)`);
    await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
    await tx
      .delete(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, user.id));
    await tx.execute(
      sql`insert into tournament.history(actor, action) values(${user.id}, 'PASSWORD RESET')`,
    );
    return true;
  });
  if (!saved) return invalidLink;

  await clearSessionCookie();
  redirect("/login?reset=success");
}
