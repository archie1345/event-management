import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import {
  type RegisteredEntryViewDTO,
  SmartEntryBuilder,
} from "./_components/smart-entry-builder";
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

  if (!contingent || contingent.status !== "UNLOCKED") {
    redirect("/dashboard");
  }

  const [[event], athleteRows, classRows, entryRows] = await Promise.all([
    db.select().from(events).where(eq(events.id, contingent.eventId)),
    db
      .select({
        id: athletes.id,
        fullName: athletes.fullName,
        gender: athletes.gender,
        weightKg: athletes.weightKg,
        beltRank: athletes.beltRank,
        docStatus: athletes.docStatus,
      })
      .from(athletes)
      .where(eq(athletes.contingentId, contingent.id))
      .orderBy(asc(athletes.fullName)),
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
        entry: competitionEntries,
        cls: competitionClasses,
        inv: invoices,
        schedule: sql<string | null>`(select max(w.scheduled) from weigh_in_logs w where w.entry_id = ${competitionEntries.id})`,
      })
      .from(competitionEntries)
      .innerJoin(
        competitionClasses,
        eq(competitionEntries.competitionClassId, competitionClasses.id),
      )
      .leftJoin(invoices, eq(competitionEntries.invoiceId, invoices.id))
      .where(eq(competitionEntries.contingentId, contingent.id))
      .orderBy(desc(competitionEntries.createdAt)),
  ]);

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
            eq(competitionEntryAthletes.athleteId, athletes.id),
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
    ({ entry, cls, inv, schedule }) => ({
      id: entry.id,
      classId: cls.id,
      classLabel: cls.searchLabel,
      discipline: cls.discipline,
      weighInSessionLabel: schedule ?? cls.weighInSessionLabel,
      teamName: entry.teamName,
      athleteNames: namesByEntry.get(entry.id) ?? [],
      calculatedFee: entry.calculatedFee,
      status: entry.status,
      invoiceNumber: inv?.invoiceNumber ?? null,
    }),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kelas Pertandingan & Multi-Batch Checkout"
        description="Pilih atlet, cari kelas Kyorugi atau Poomsae secara instan, lalu checkout menjadi tagihan."
        actions={
          <Link className="btn-secondary" href="/dashboard/invoices">
            Lihat Tagihan
          </Link>
        }
      />
      <SmartEntryBuilder
        athletes={athleteRows}
        classes={classRows}
        entries={formattedEntries}
        revisionFee={event?.revisionFee ?? 75000}
      />
    </div>
  );
}
