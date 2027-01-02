"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { events } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { change, check, userError } from "@/lib/tournament";

export async function changeRegistration(
  _previous: { error?: string; success?: boolean },
  form: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const staff = await requireStaffSession(["ADMIN", "PANITIA"]);
  const id = z.uuid().parse(form.get("eventId"));
  const intent = z
    .enum(["publish", "lock", "reopen"])
    .parse(form.get("intent"));

  try {
    await change(staff, form, async (tx) => {
      const [event] = await tx
        .select({
          status: events.status,
          open: events.registrationOpen,
          locked: sql<boolean>`tournament.is_locked(events)`,
        })
        .from(events)
        .where(eq(events.id, id))
        .for("update");
      check(event && !event.locked, "Event terkunci.");
      check(
        intent === "publish"
          ? event.status === "READY"
          : event.status === "OPEN" &&
              (intent === "lock"
                ? event.open
                : !event.open && staff.role === "ADMIN"),
        "Perubahan status pendaftaran tidak diizinkan.",
      );
      await tx
        .update(events)
        .set({ status: "OPEN", registrationOpen: intent !== "lock" })
        .where(eq(events.id, id));
    });
  } catch (error) {
    return {
      error: userError(error, "Status pendaftaran belum dapat diubah."),
    };
  }
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/register");
  return { success: true };
}
