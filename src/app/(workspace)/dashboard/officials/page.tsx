import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { registrationIsOpen } from "@/lib/event-registration";
import { OfficialsBoard, type TeamOfficial } from "./_components/officials-board";

export default async function Officials({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requireSession();
  const { q = "" } = await searchParams;
  const {
    rows: [team],
  } = await db.execute<{ open: boolean; locked: boolean }>(sql`
    select ${registrationIsOpen} or c.admin_override_open open, tournament.is_locked(events) locked
    from events join contingents c on c.event_id=events.id
    where c.id=${user.contingentId ?? null} and c.owner_user_id=${user.userId} and c.status='UNLOCKED'`);
  if (!team) redirect("/dashboard");
  const { rows: people } = await db.execute<TeamOfficial>(sql`
    select id,name,duty,phone,photo_key,cert_key,doc_status,doc_note
    from tournament.officials where team=${user.contingentId} order by name,id`);
  return (
    <OfficialsBoard
      people={people}
      open={team.open}
      locked={team.locked}
      initialQuery={q}
    />
  );
}
