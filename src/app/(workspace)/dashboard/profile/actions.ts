"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { contingentProfiles, contingents } from "@/db";
import { requireSession } from "@/lib/auth";
import { uploadFileToMinio } from "@/lib/storage";
import { change, check, userError } from "@/lib/tournament";
import type { ActionState } from "@/actions/auth-actions";

const requiredText = z.string().trim().min(2).max(200);
const fields = z.object({
  name: requiredText,
  province: requiredText,
  city: requiredText,
  district: requiredText,
  address: z.string().trim().max(1000),
  contactPerson: requiredText,
  contactWhatsapp: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{8,22}$/, "Periksa nomor WhatsApp."),
  contactEmail: z.union([z.email(), z.literal("")]),
});

export async function saveProfile(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const session = await requireSession();
  if (session.role !== "KONTINGEN") return { error: "Akses ditolak." };
  const parsed = fields.safeParse(Object.fromEntries(form));
  if (!parsed.success)
    return { error: "Periksa data profil dan kontak kontingen." };

  try {
    await change(session, form, async (tx) => {
      const logo = form.get("logo");
      let logoKey: string | undefined;
      if (logo instanceof File && logo.size > 0) {
        check(logo.size <= 2 * 1024 * 1024, "Logo maksimal 2 MB.");
        check(
          ["image/png", "image/jpeg", "image/svg+xml"].includes(logo.type),
          "Gunakan logo PNG, JPG, atau SVG.",
        );
        logoKey = await uploadFileToMinio(
          logo,
          `profiles/${session.userId}`,
          true,
        );
      }
      const data = {
        ...parsed.data,
        contactEmail: parsed.data.contactEmail || null,
        updatedAt: new Date(),
        ...(logoKey ? { logoKey } : {}),
      };
      await tx
        .insert(contingentProfiles)
        .values({ ...data, ownerUserId: session.userId })
        .onConflictDoUpdate({
          target: contingentProfiles.ownerUserId,
          set: data,
        });
      if (logoKey && session.contingentId)
        await tx
          .update(contingents)
          .set({ logoKey })
          .where(
            and(
              eq(contingents.id, session.contingentId),
              eq(contingents.ownerUserId, session.userId),
            ),
          );
    });
    revalidatePath("/dashboard/profile");
    return { success: "Profil kontingen disimpan." };
  } catch (error) {
    return { error: userError(error, "Profil belum dapat disimpan.") };
  }
}
