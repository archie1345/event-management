import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { ArenaRefresh } from "@/components/arena-refresh";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { dayLabel, teamMatches } from "@/lib/team-schedule";
import { ScheduleBoard } from "./_components/schedule-board";

export default async function TeamSchedule({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { contingentId } = await requireSession();
  const { q = "" } = await searchParams;
  const {
    rows: [team],
  } = await db.execute<Record<string, string>>(sql`
    select c.name,e.id event_id,e.zone,(now() at time zone e.zone)::date::text today
    from contingents c join events e on e.id=c.event_id
    where c.id=${contingentId ?? null} and c.status='UNLOCKED'`);
  if (!team) redirect("/dashboard");
  const matches = await teamMatches(contingentId!);
  const days = Array.from(new Set(matches.map((m) => m.day).filter(Boolean)))
    .sort()
    .map((day) => ({ day, label: dayLabel(day) }));
  return (
    <>
      <ArenaRefresh />
      <ScheduleBoard
        matches={matches}
        days={days}
        today={team.today}
        zone={team.zone}
        team={team.name}
        eventId={team.event_id}
        initialQuery={q}
      />
    </>
  );
}
