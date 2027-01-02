"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { contingents } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { change, check, userError } from "@/lib/tournament";

export async function changeTeamAccess(form: FormData) {
  const admin = await requireStaffSession(["ADMIN"]);
  const team = z.uuid().parse(form.get("teamId"));
  const event = z.uuid().parse(form.get("eventId"));
  const open = z.enum(["open", "close"]).parse(form.get("intent")) === "open";
  const path = `/admin?view=teams&event=${event}`;
  try {
    check(
      String(form.get("reason") ?? "").trim(),
      "Isi alasan perubahan akses.",
    );
    await change(admin, form, async (tx) => {
      const updated = await tx
        .update(contingents)
        .set({ adminOverrideOpen: open })
        .where(and(eq(contingents.id, team), eq(contingents.eventId, event)));
      check(updated.rowCount, "Kontingen tidak ditemukan di event ini.");
    });
  } catch (error) {
    redirect(
      `${path}&registrationError=${encodeURIComponent(userError(error, "Akses belum dapat diperbarui."))}`,
    );
  }
  revalidatePath("/admin");
  redirect(`${path}&access=${open ? "open" : "closed"}`);
}
