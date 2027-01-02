"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  contingentProfiles,
  contingents,
  db,
  events,
  invoices,
  users,
} from "@/db";
import { createSessionCookie, requireSession } from "@/lib/auth";
import { registrationIsOpen } from "@/lib/event-registration";
import { change, check, userError } from "@/lib/tournament";

export async function joinOrSwitchEvent(form: FormData) {
  const user = await requireSession();
  if (user.role !== "KONTINGEN") redirect("/admin");
  const event = z.uuid().parse(form.get("eventId"));
  let selected: { teamId: string; passwordHash: string };
  try {
    selected = await change(user, form, async (tx) => {
      const [active] = await tx
        .select()
        .from(events)
        .where(eq(events.id, event))
        .for("update");
      check(active, "Kejuaraan tidak ditemukan.");
      const [account] = await tx
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, user.userId));
      const [joined] = await tx
        .select({ id: contingents.id })
        .from(contingents)
        .where(
          and(
            eq(contingents.ownerUserId, user.userId),
            eq(contingents.eventId, event),
          ),
        );
      if (joined)
        return { teamId: joined.id, passwordHash: account.passwordHash };

      const [registration] = await tx
        .select({ id: events.id })
        .from(events)
        .where(and(eq(events.id, event), registrationIsOpen));
      check(registration, "Pendaftaran kejuaraan ini sedang tidak dibuka.");
      const [profile] = await tx
        .select()
        .from(contingentProfiles)
        .where(eq(contingentProfiles.ownerUserId, user.userId));
      check(
        profile?.district && profile.contactWhatsapp,
        "Lengkapi profil kontingen sebelum mendaftar.",
      );
      const [team] = await tx
        .insert(contingents)
        .values({
          eventId: event,
          ownerUserId: user.userId,
          name: profile.name,
          address: profile.address,
          province: profile.province,
          provinceCode: profile.provinceCode,
          city: profile.city,
          cityCode: profile.cityCode,
          district: profile.district,
          districtCode: profile.districtCode,
          managerName: profile.contactPerson,
          managerWhatsapp: profile.contactWhatsapp,
          contactEmail: profile.contactEmail,
          status: "LOCKED",
        })
        .returning({ id: contingents.id });
      await tx.insert(invoices).values({
        invoiceNumber: "INV-KTG-" + randomUUID().slice(0, 12).toUpperCase(),
        contingentId: team.id,
        type: "CONTINGENT_REGISTRATION",
        totalAmount: active.contingentFee,
        status: "UNPAID",
      });
      return { teamId: team.id, passwordHash: account.passwordHash };
    });
  } catch (error) {
    redirect(
      `/dashboard/profile?error=${encodeURIComponent(userError(error, "Tidak dapat memilih kejuaraan."))}`,
    );
  }
  const [admin] = user.impersonatorId
    ? await db
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(
          and(
            eq(users.id, user.impersonatorId),
            eq(users.role, "ADMIN"),
            eq(users.suspended, false),
          ),
        )
    : [];
  if (user.impersonatorId && !admin) redirect("/login");
  await createSessionCookie(
    { ...user, contingentId: selected.teamId },
    selected.passwordHash,
    false,
    admin?.passwordHash,
  );
  redirect("/dashboard");
}
