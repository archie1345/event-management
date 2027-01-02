import { redirect } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import LiveWorkspace from "../../admin/live/_components/workspace";
import { AthletesBoard } from "./_components/athletes-board";
import type { TeamEntry } from "./_components/athlete-modals";
import {
  athletes,
  competitionClasses,
  competitionEntries,
  contingents,
  db,
  events,
} from "@/db";
import { requireSession } from "@/lib/auth";
import { registrationIsOpen } from "@/lib/event-registration";

export default async function ContingentAthletesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const session = await requireSession();
  if (session.role !== "KONTINGEN" || !session.contingentId)
    redirect("/dashboard");
  const { tab, q = "" } = await searchParams;
  if (tab === "transfer")
    return <LiveWorkspace searchParams={searchParams} transferOnly />;

  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId));
  if (!contingent || contingent.status !== "UNLOCKED") redirect("/dashboard");

  const [[event], athleteRows, classes, entries] = await Promise.all([
    db
      .select({ open: registrationIsOpen, revisionFee: events.revisionFee })
      .from(events)
      .where(eq(events.id, contingent.eventId)),
    db
      .select({
        id: athletes.id,
        fullName: athletes.fullName,
        gender: athletes.gender,
        birthPlace: athletes.birthPlace,
        birthDate: athletes.birthDate,
        weightKg: athletes.weightKg,
        heightCm: athletes.heightCm,
        beltRank: athletes.beltRank,
        photoKey: athletes.photoKey,
        identityDocKey: athletes.identityDocKey,
        beltCertKey: athletes.beltCertKey,
        docStatus: athletes.docStatus,
        docAdminNote: athletes.docAdminNote,
      })
      .from(athletes)
      .where(eq(athletes.contingentId, contingent.id))
      .orderBy(desc(athletes.createdAt), athletes.id),
    db
      .select()
      .from(competitionClasses)
      .where(
        and(
          eq(competitionClasses.eventId, contingent.eventId),
          eq(competitionClasses.isActive, true),
        ),
      )
      .orderBy(asc(competitionClasses.code)),
    db
      .select({
        id: competitionEntries.id,
        classId: competitionEntries.competitionClassId,
        classLabel: competitionClasses.searchLabel,
        teamName: competitionEntries.teamName,
        fee: competitionEntries.calculatedFee,
        status: competitionEntries.status,
        athleteIds: sql<string[]>`array(
          select l.athlete_id::text from competition_entry_athletes l
          where l.entry_id=${competitionEntries.id})`,
        revising: sql<boolean>`exists(
          select from revision_requests r where r.entry_id=${competitionEntries.id}
          and r.status in ('AWAITING_PAYMENT','WAITING_CONFIRMATION'))`,
      })
      .from(competitionEntries)
      .innerJoin(
        competitionClasses,
        eq(competitionClasses.id, competitionEntries.competitionClassId),
      )
      .where(eq(competitionEntries.contingentId, contingent.id))
      .orderBy(desc(competitionEntries.createdAt), competitionEntries.id),
  ]);

  return (
    <AthletesBoard
      athletes={athleteRows}
      entries={entries satisfies TeamEntry[]}
      classes={classes}
      revisionFee={event.revisionFee}
      open={event.open || contingent.adminOverrideOpen}
      initialQuery={q}
    />
  );
}
