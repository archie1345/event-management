import { and, eq, or, sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { contingentProfiles, contingents, db, events } from "@/db";
import { requireSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { registrationIsOpen } from "@/lib/event-registration";
import { joinOrSwitchEvent } from "./events";
import { ProfileForm } from "./profile-form";

export default async function ContingentProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  if (session.role !== "KONTINGEN") redirect("/admin");
  const [profile] = await db
    .select()
    .from(contingentProfiles)
    .where(eq(contingentProfiles.ownerUserId, session.userId));

  const [team] =
    profile || !session.contingentId
      ? []
      : await db
          .select()
          .from(contingents)
          .where(
            and(
              eq(contingents.id, session.contingentId),
              eq(contingents.ownerUserId, session.userId),
            ),
          );

  const choices = await db
    .select({
      id: events.id,
      name: events.name,
      date: events.eventDateLabel,
      teamId: contingents.id,
    })
    .from(events)
    .leftJoin(
      contingents,
      and(
        eq(contingents.eventId, events.id),
        eq(contingents.ownerUserId, session.userId),
      ),
    )
    .where(or(sql`${contingents.id} is not null`, registrationIsOpen))
    .orderBy(events.name, events.id);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Profil Kontingen"
        description="Kelola identitas dan kontak kontingen untuk pendaftaran kejuaraan."
      />
      <ProfileForm
        profile={
          profile ?? {
            name: team?.name,
            address: team?.address ?? "",
            province: team?.province,
            city: team?.city,
            district: team?.district ?? "",
            contactPerson: team?.managerName,
            contactWhatsapp: team?.managerWhatsapp,
            contactEmail: team?.contactEmail ?? session.email,
          }
        }
      />
      <section className="panel space-y-3">
        <h2>Kejuaraan Kontingen</h2>
        {error && (
          <p role="alert" className="alert-error">
            {error}
          </p>
        )}
        {!choices.length && (
          <p className="muted">Belum ada kejuaraan yang dapat dipilih.</p>
        )}
        {choices.map((event) => (
          <div
            key={event.id}
            className="subpanel flex flex-wrap items-center justify-between gap-2"
          >
            <div className="min-w-0">
              <strong>{event.name}</strong>
              <p className="muted">{event.date}</p>
            </div>
            {event.teamId && event.teamId === session.contingentId ? (
              <span className="badge badge-ok">Event Aktif</span>
            ) : (
              <form action={joinOrSwitchEvent}>
                <input type="hidden" name="eventId" value={event.id} />
                <button type="submit" className="btn-secondary">
                  {event.teamId ? "Pilih Kejuaraan" : "Daftar Kejuaraan"}
                </button>
              </form>
            )}
          </div>
        ))}
      </section>
    </section>
  );
}
