import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { and, asc, eq, sql } from "drizzle-orm";
import { Scale } from "lucide-react";
import {
  WeighImportPanel,
  type WeighDraft,
} from "../_components/weigh-import-panel";
import { WeighInModalTrigger } from "./_components/weigh-in-modal";
import {
  athletes,
  competitionClasses,
  competitionEntries,
  competitionEntryAthletes,
  contingents,
  db,
  users,
  weighInLogs,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { allowed } from "@/lib/tournament";
import { listing, StatusBadge, type Params } from "../_lib/list";

export default async function AdminWeighInPage(props: Params) {
  const staff = await requireStaffSession();
  const p = await props.searchParams;
  const { event, id, q, like, status, filters, pager, offset } =
    await listing(props);

  const canEdit =
    allowed(staff.role, "edit") &&
    (!event?.locked || staff.role === "ADMIN");
  const canImport =
    allowed(staff.role, "import") &&
    allowed(staff.role, "weigh") &&
    (!event?.locked || staff.role === "ADMIN");

  const [draft] =
    p.draft && event
      ? (
          await db.execute<WeighDraft>(
            sql`select rows,file from tournament.drafts where id::text=${p.draft} and created>now()-interval '1 hour' and actor=${staff.userId} and event_id=${id} and kind='weigh' and confirmed is null`,
          )
        ).rows
      : [];

  const previewPage = Math.max(
    1,
    Math.min(
      Number.parseInt(p.preview) || 1,
      Math.ceil((draft?.rows.length || 1) / 25),
    ),
  );

  const rows = await db
    .select({
      entry: competitionEntries,
      cls: competitionClasses,
      ath: athletes,
      ctg: contingents,
      log: weighInLogs,
      operatorName: users.name,
      checkedLocal: sql<string | null>`to_char(weigh_in_logs.checked_at at time zone coalesce(${event?.zone ?? "Asia/Jakarta"},'Asia/Jakarta'),'DD Mon YYYY HH24:MI')`,
      version: sql<string>`weigh_in_logs.xmin::text`,
      team: sql<string>`(select name from contingents t join tournament.roster r on t.id=r.represented where r.athlete_id=athletes.id)`,
    })
    .from(competitionEntries)
    .innerJoin(
      competitionClasses,
      eq(competitionEntries.competitionClassId, competitionClasses.id),
    )
    .innerJoin(
      competitionEntryAthletes,
      eq(competitionEntryAthletes.entryId, competitionEntries.id),
    )
    .innerJoin(athletes, eq(competitionEntryAthletes.athleteId, athletes.id))
    .innerJoin(contingents, eq(competitionEntries.contingentId, contingents.id))
    .leftJoin(
      weighInLogs,
      and(
        eq(weighInLogs.entryId, competitionEntries.id),
        eq(weighInLogs.athleteId, athletes.id),
      ),
    )
    .leftJoin(users, eq(weighInLogs.checkedByUserId, users.id))
    .where(
      and(
        eq(competitionClasses.eventId, id),
        sql`concat_ws(' ',athletes.full_name,competition_classes.code,(select name from contingents t join tournament.roster r on t.id=r.represented where r.athlete_id=athletes.id)) ilike ${like} and (${!status} or coalesce(weigh_in_logs.result::text,'NOT_CHECKED')=${status})`,
        eq(competitionClasses.discipline, "KYORUGI"),
        eq(competitionEntries.status, "PAID_LOCKED"),
      ),
    )
    .limit(21)
    .offset(offset)
    .orderBy(
      asc(weighInLogs.scheduled),
      asc(competitionClasses.weighInSessionLabel),
      asc(competitionClasses.code),
      asc(athletes.fullName),
    );

  const grouped = new Map<string, typeof rows>();
  for (const row of rows.slice(0, 20)) {
    const sessionKey =
      row.log?.scheduled?.replace("T", " ") ??
      row.cls.weighInSessionLabel ??
      "Sesi Umum (Jadwal Belum Diatur)";
    const list = grouped.get(sessionKey) ?? [];
    list.push(row);
    grouped.set(sessionKey, list);
  }

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="overline">
            TIMBANG BADAN · {event?.name ?? "PENYELENGGARA"}
          </p>
          <h1 className="mt-1">Input Hasil Timbang Badan</h1>
          <p className="muted text-sm mt-1">
            Menampilkan peserta Kyorugi berstatus Lunas & Terkunci. Impor berkas Excel/CSV dengan pratinjau validasi atau catat hasil timbang langsung per atlet.
          </p>
        </div>
        <div className="row-actions">
          {allowed(staff.role, "manage") && (
            <Link
              className="btn-secondary"
              href={`/admin/weigh-in/schedule?event=${id}`}
            >
              Jadwal Sesi per Kelas
            </Link>
          )}
          <Link
            className="btn-secondary"
            href={`/admin/live?tab=weigh&event=${id}`}
          >
            Log & Koreksi Jadwal
          </Link>
        </div>
      </div>

      {p.error && (
        <div className="alert-error" role="alert">
          {p.error}
        </div>
      )}
      {p.ok && (
        <div className="alert-ok" role="status">
          Data timbang badan berhasil disimpan dan dicatat dalam riwayat audit.
        </div>
      )}

      {event && canImport && (
        <WeighImportPanel
          eventId={id}
          eventSlug={event.slug}
          locked={event.locked}
          workspace="weigh-in"
          draftId={p.draft}
          draft={draft}
          previewPage={previewPage}
          openByDefault={Boolean(p.error)}
          baseUrl={`/admin/weigh-in?event=${id}`}
        />
      )}

      <section className="panel space-y-4">
        {filters(
          [
            "NOT_CHECKED",
            "PASSED",
            "OVERWEIGHT",
            "UNDERWEIGHT",
            "DISQUALIFIED",
          ],
          "",
          "Cari nama atlet, kode kelas, atau kontingen…",
        )}

        {event?.locked && staff.role !== "ADMIN" && (
          <div className="alert-error" role="status">
            Event terkunci pada H+1. Hanya Admin yang dapat mencatat atau mengoreksi data timbang badan.
          </div>
        )}

        {rows.length === 0 ? (
          <div className="empty-state">
            {q || status
              ? "Tidak ada peserta Kyorugi yang sesuai dengan filter timbang badan."
              : "Belum ada peserta Kyorugi berstatus Lunas & Terkunci pada event ini."}
          </div>
        ) : (
          <div className="space-y-5">
            {Array.from(grouped.entries()).map(([sessionLabel, items]) => (
              <div key={sessionLabel} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2 font-bold">
                    <Scale aria-hidden="true" />
                    <span>{sessionLabel}</span>
                  </div>
                  <span className="badge badge-neutral">
                    {items.length} atlet
                  </span>
                </div>

                <div className="table-wrap">
                  <RecordTable>
                    <thead>
                      <tr>
                        <th>Atlet</th>
                        <th>Kontingen</th>
                        <th>Kelas & Batas Berat</th>
                        <th>Hasil & Berat Aktual</th>
                        <th>Riwayat Sumber & Petugas</th>
                        {canEdit && <th>Input / Koreksi Manual</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map(
                        ({
                          entry,
                          ath,
                          cls,
                          ctg,
                          log,
                          operatorName,
                          checkedLocal,
                          version,
                          team,
                        }) => {
                          const hasSavedWeight = log?.measuredWeightKg != null;
                          return (
                            <tr key={`${entry.id}-${ath.id}`}>
                              <td>
                                <Link
                                  href={`/admin/athletes/${ath.id}?event=${id}`}
                                  className="accent"
                                >
                                  {ath.fullName}
                                </Link>
                                <div className="muted text-xs">
                                  {ath.gender === "M" ? "Putra (M)" : "Putri (F)"} ·{" "}
                                  <span className="font-mono">
                                    ID: {ath.id.slice(0, 8)}…
                                  </span>
                                </div>
                              </td>
                              <td>{team ?? ctg.name}</td>
                              <td>
                                <strong>{cls.code}</strong>
                                <div className="muted text-xs">
                                  {cls.weightLabel || cls.searchLabel} · Awal:{" "}
                                  {ath.weightKg} kg
                                </div>
                              </td>
                              <td>
                                <StatusBadge
                                  value={log?.result ?? "NOT_CHECKED"}
                                />
                                {hasSavedWeight && (
                                  <div className="font-bold mt-1">
                                    {log?.measuredWeightKg} kg
                                  </div>
                                )}
                              </td>
                              <td className="cell-wrap">
                                {log ? (
                                  <div className="text-xs space-y-0.5">
                                    <div className="font-medium">
                                      {log.source || "Manual"}
                                    </div>
                                    <div className="muted">
                                      {operatorName
                                        ? `Oleh: ${operatorName}`
                                        : "Belum diverifikasi"}
                                      {checkedLocal ? ` · ${checkedLocal}` : ""}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="muted text-xs">
                                    Belum ada pembacaan
                                  </span>
                                )}
                              </td>
                              {canEdit && (
                                <td>
                                  <WeighInModalTrigger
                                    eventId={id}
                                    entryId={entry.id}
                                    athleteId={ath.id}
                                    athleteName={ath.fullName}
                                    contingentName={team ?? ctg.name}
                                    classCode={cls.code}
                                    weightLabel={
                                      cls.weightLabel || cls.searchLabel
                                    }
                                    registeredWeightKg={ath.weightKg}
                                    version={version ?? ""}
                                    measuredWeightKg={
                                      log?.measuredWeightKg ?? null
                                    }
                                    currentResult={log?.result ?? null}
                                    locked={Boolean(event?.locked)}
                                  />
                                </td>
                              )}
                            </tr>
                          );
                        },
                      )}
                    </tbody>
                  </RecordTable>
                </div>
              </div>
            ))}
          </div>
        )}
        {pager(rows.length)}
      </section>
    </div>
  );
}
