import { asc, eq, sql } from "drizzle-orm";
import {
  ResultsWorkspace,
  type ResultMatchRow,
} from "./_components/results-workspace";
import { classWinners, competitionClasses, db, matches } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { listing, type Params } from "../_lib/list";

export default async function AdminResultsPage(props: Params) {
  const staff = await requireStaffSession();
  const p = await props.searchParams;
  const { event, id } = await listing(props);

  const rawMatches = id
    ? await db
        .select({
          id: matches.id,
          version: sql<string>`matches.xmin::text`,
          arena: matches.arena,
          matchNumber: matches.matchNumber,
          roundLabel: matches.roundLabel,
          classCode: competitionClasses.code,
          className: competitionClasses.searchLabel,
          blueEntryId: matches.blueEntryId,
          redEntryId: matches.redEntryId,
          winnerCorner: matches.winnerCorner,
          scoreSummary: matches.scoreSummary,
          published: matches.published,
          blueLabel: sql<string>`coalesce((select string_agg(a.full_name, ', ' order by a.full_name) from competition_entry_athletes cea join athletes a on a.id = cea.athlete_id where cea.entry_id = matches.blue_entry_id), 'TBD')`,
          blueTeam: sql<string>`coalesce((select c.name from competition_entries ce join contingents c on c.id = ce.contingent_id where ce.id = matches.blue_entry_id), '')`,
          redLabel: sql<string>`coalesce((select string_agg(a.full_name, ', ' order by a.full_name) from competition_entry_athletes cea join athletes a on a.id = cea.athlete_id where cea.entry_id = matches.red_entry_id), 'TBD')`,
          redTeam: sql<string>`coalesce((select c.name from competition_entries ce join contingents c on c.id = ce.contingent_id where ce.id = matches.red_entry_id), '')`,
        })
        .from(matches)
        .innerJoin(
          competitionClasses,
          eq(matches.competitionClassId, competitionClasses.id),
        )
        .where(eq(matches.eventId, id))
        .orderBy(asc(matches.arena), asc(matches.matchNumber))
    : [];

  const winners = await db.select({
    classCode: classWinners.classCodeSnapshot,
    classId: classWinners.competitionClassId,
    name: classWinners.goldAthleteName,
    team: classWinners.goldTeamName,
    locked: classWinners.locked,
    published: classWinners.published,
  }).from(classWinners).where(eq(classWinners.eventId, id));

  const rows: ResultMatchRow[] = rawMatches.map((m) => ({
    id: m.id,
    version: m.version,
    arena: m.arena,
    matchNumber: m.matchNumber,
    roundLabel: m.roundLabel,
    classCode: m.classCode,
    className: m.className,
    blueLabel: m.blueLabel,
    blueTeam: m.blueTeam,
    redLabel: m.redLabel,
    redTeam: m.redTeam,
    hasBlue: Boolean(m.blueEntryId),
    hasRed: Boolean(m.redEntryId),
    winnerCorner: m.winnerCorner,
    scoreSummary: m.scoreSummary,
    published: m.published,
  }));

  return (
    <div className="space-y-4">
      {p.error && (
        <div className="alert-error" role="alert">
          {p.error}
        </div>
      )}
      {p.ok && (
        <div className="alert-ok" role="status">
          Hasil pertandingan berhasil disimpan / dipublikasikan.
        </div>
      )}
      <ResultsWorkspace
        eventId={id}
        eventName={event?.name ?? "Event Aktif"}
        locked={Boolean(event?.locked)}
        role={staff.role}
        matches={rows}
        winners={winners}
        initialTab={p.view === "class-winners" ? "publish" : "matches"}
      />
    </div>
  );
}
