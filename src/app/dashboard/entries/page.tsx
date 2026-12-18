import { redirect } from "next/navigation";
import { asc, desc, eq, inArray } from "drizzle-orm";
import {
  type RegisteredEntryViewDTO,
  SmartEntryBuilder,
} from "@/components/smart-entry-builder";
import {
  athletes,
  competitionClasses,
  competitionEntries,
  competitionEntryAthletes,
  contingents,
  db,
  events,
  invoices,
} from "@/db";
import { requireSession } from "@/lib/auth";

export default async function ContingentEntriesPage() {
  const session = await requireSession();
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  if (contingent.status !== "UNLOCKED") {
    redirect("/dashboard");
  }

  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, contingent.eventId));

  const athleteRows = await db
    .select()
    .from(athletes)
    .where(eq(athletes.contingentId, contingent.id))
    .orderBy(asc(athletes.fullName));

  const classRows = await db
    .select()
    .from(competitionClasses)
    .where(eq(competitionClasses.eventId, contingent.eventId))
    .orderBy(asc(competitionClasses.code));

  const entryRows = await db
    .select({
      entry: competitionEntries,
      cls: competitionClasses,
      inv: invoices,
    })
    .from(competitionEntries)
    .innerJoin(
      competitionClasses,
      eq(competitionEntries.competitionClassId, competitionClasses.id)
    )
    .leftJoin(invoices, eq(competitionEntries.invoiceId, invoices.id))
    .where(eq(competitionEntries.contingentId, contingent.id))
    .orderBy(desc(competitionEntries.createdAt));

  const entryIds = entryRows.map((r) => r.entry.id);
  const entryAthleteLinks =
    entryIds.length > 0
      ? await db
          .select({
            entryId: competitionEntryAthletes.entryId,
            fullName: athletes.fullName,
          })
          .from(competitionEntryAthletes)
          .innerJoin(
            athletes,
            eq(competitionEntryAthletes.athleteId, athletes.id)
          )
          .where(inArray(competitionEntryAthletes.entryId, entryIds))
      : [];

  const namesByEntry = new Map<string, string[]>();
  for (const link of entryAthleteLinks) {
    const arr = namesByEntry.get(link.entryId) ?? [];
    arr.push(link.fullName);
    namesByEntry.set(link.entryId, arr);
  }

  const formattedEntries: RegisteredEntryViewDTO[] = entryRows.map(
    ({ entry, cls, inv }) => ({
      id: entry.id,
      classId: cls.id,
      classLabel: cls.searchLabel,
      discipline: cls.discipline,
      weighInSessionLabel: cls.weighInSessionLabel,
      teamName: entry.teamName,
      athleteNames: namesByEntry.get(entry.id) ?? [],
      calculatedFee: entry.calculatedFee,
      status: entry.status,
      invoiceNumber: inv?.invoiceNumber ?? null,
    })
  );

  return (
    <SmartEntryBuilder
      athletes={athleteRows}
      classes={classRows}
      entries={formattedEntries}
      revisionFee={event?.revisionFee ?? 75000}
    />
  );
}
