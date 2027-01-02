"use server";

import { and, desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contingents, db, users } from "@/db";
import {
  createSessionCookie,
  requireSession,
  requireStaffSession,
} from "@/lib/auth";
import { change, check } from "@/lib/tournament";

export async function startImpersonation(form: FormData) {
  const admin = await requireStaffSession(["ADMIN"]);
  check(!admin.impersonatorId, "Akhiri sesi penyamaran terlebih dahulu.");
  const target = z.uuid().parse(form.get("userId"));
  const reason = z.string().trim().min(1).max(500).parse(form.get("reason"));
  const event = String(form.get("event") ?? "");
  const { user, team, passwordHash } = await change(admin, form, async (tx) => {
    const [actor] = await tx
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, admin.userId));
    const [user] = await tx
      .select()
      .from(users)
      .where(and(eq(users.id, target), eq(users.suspended, false)))
      .for("share");
    check(
      actor && user && user.role !== "ADMIN",
      "Pilih akun Panitia atau Kontingen yang aktif.",
    );
    const [team] =
      user.role === "KONTINGEN"
        ? await tx
            .select({ id: contingents.id })
            .from(contingents)
            .where(eq(contingents.ownerUserId, user.id))
            .orderBy(
              sql`(event_id::text=${event}) desc`,
              desc(contingents.createdAt),
              contingents.id,
            )
            .limit(1)
        : [];
    check(
      user.role !== "KONTINGEN" || team,
      "Akun ini belum terdaftar pada event.",
    );
    await tx.execute(sql`insert into tournament.history(actor,impersonator,action,reason)
      values(${user.id},${admin.userId},'IMPERSONATION START',${reason})`);
    return { user, team, passwordHash: actor.passwordHash };
  });
  await createSessionCookie(
    {
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      contingentId: team?.id,
      impersonatorId: admin.userId,
    },
    user.passwordHash,
    false,
    passwordHash,
  );
  redirect(user.role === "KONTINGEN" ? "/dashboard" : "/admin");
}

export async function stopImpersonation() {
  const session = await requireSession();
  if (!session.impersonatorId) redirect("/admin");
  const [admin] = await db
    .select()
    .from(users)
    .where(
      and(
        eq(users.id, session.impersonatorId),
        eq(users.role, "ADMIN"),
        eq(users.suspended, false),
      ),
    );
  if (!admin) redirect("/login");
  await db.execute(sql`insert into tournament.history(actor,impersonator,action)
    values(${session.userId},${admin.id},'IMPERSONATION END')`);
  await createSessionCookie(
    {
      userId: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    },
    admin.passwordHash,
    false,
  );
  redirect("/admin/users");
}
