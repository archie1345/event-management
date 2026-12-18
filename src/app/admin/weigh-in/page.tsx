import { listing, type Params } from "../list";
import { sql } from "drizzle-orm";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { Scale } from "lucide-react";
import { recordWeighInAction } from "@/actions/admin-actions";
import {
  athletes,
  competitionClasses,
  competitionEntries,
  competitionEntryAthletes,
  contingents,
  db,
  weighInLogs,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";

export default async function AdminWeighInPage(props: Params) {
  const staff = await requireStaffSession();
  const { event, id, like, status, filters, pager, offset } =
    await listing(props);

  const rows = await db
    .select({
      entry: competitionEntries,
      cls: competitionClasses,
      ath: athletes,
      ctg: contingents,
      log: weighInLogs,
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

  // Group automatically by Weigh-In Schedule Session
  const grouped = new Map<string, typeof rows>();
  for (const row of rows.slice(0, 20)) {
    const sessionKey =
      row.log?.scheduled?.replace("T", " ") ??
      row.cls.weighInSessionLabel ??
      "Jadwal Sesi Umum (Belum Diatur)";
    const list = grouped.get(sessionKey) ?? [];
    list.push(row);
    grouped.set(sessionKey, list);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Meja timbang</h1>
        <p className="text-xs text-slate-500 mt-1">
          Hanya menampilkan atlet Kyorugi yang pendaftarannya sudah Lunas &
          Terkunci. Bila atlet gagal timbang badan, kontingen dapat mengajukan
          Tiket Pindah Kelas berbayar atau didiskualifikasi.
        </p>
      </div>

      <Link className="primary" href={"/admin/live?tab=weigh&event=" + id}>
        Impor Excel / CSV dan jadwal
      </Link>
      {filters([
        "NOT_CHECKED",
        "PASSED",
        "OVERWEIGHT",
        "UNDERWEIGHT",
        "DISQUALIFIED",
      ])}
      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Belum ada atlet Kyorugi berstatus Lunas & Terkunci untuk ditimbang.
        </div>
      ) : (
        Array.from(grouped.entries()).map(([sessionLabel, items]) => (
          <div
            key={sessionLabel}
            className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
          >
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold">{sessionLabel}</h2>
              </div>
              <span className="text-xs text-slate-300">
                {items.length} Atlet
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {items.map(({ entry, ath, cls, ctg, log, version, team }) => (
                <div key={`${entry.id}-${ath.id}`} className="p-4 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          {ath.fullName}
                        </span>
                        <span className="text-xs text-slate-500">
                          ({team ?? ctg.name})
                        </span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                          {cls.searchLabel}
                        </span>
                        {log && (
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              log.result === "NOT_CHECKED"
                                ? "bg-amber-100 text-amber-800"
                                : log.result === "PASSED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-red-100 text-red-800"
                            }`}
                          >
                            {log.result === "NOT_CHECKED"
                              ? "Belum diverifikasi"
                              : log.result}{" "}
                            {log.measuredWeightKg != null &&
                              log.measuredWeightKg + " kg"}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Batas Kelas: <strong>{cls.weightLabel}</strong> • Berat
                        Registrasi Awal: {ath.weightKg} kg
                      </div>
                    </div>

                    {(!event?.locked || staff.role === "SUPER_ADMIN") && (
                      <form
                        action={recordWeighInAction}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="hidden"
                          name="version"
                          value={version ?? ""}
                        />
                        <input type="hidden" name="eventId" value={id} />
                        <input type="hidden" name="entryId" value={entry.id} />
                        <input type="hidden" name="athleteId" value={ath.id} />
                        <input
                          aria-label="Berat aktual (kg)"
                          name="measuredWeightKg"
                          min="0.01"
                          max="499.99"
                          type="number"
                          step="0.01"
                          required
                          defaultValue={log?.measuredWeightKg ?? ""}
                          placeholder="Berat (kg)"
                          className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                        <select
                          aria-label="Hasil timbang"
                          name="result"
                          required
                          defaultValue={
                            log?.result === "NOT_CHECKED"
                              ? ""
                              : (log?.result ?? "")
                          }
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                        >
                          <option value="">Pilih hasil</option>
                          <option value="PASSED">LOLOS (PASS)</option>
                          <option value="OVERWEIGHT">OVERWEIGHT</option>
                          <option value="UNDERWEIGHT">UNDERWEIGHT</option>
                          <option value="DISQUALIFIED">DISKUALIFIKASI</option>
                        </select>
                        {log?.measuredWeightKg != null && (
                          <label>
                            <input type="checkbox" name="confirm" required />{" "}
                            Konfirmasi koreksi
                          </label>
                        )}
                        <input
                          required={
                            !!event?.locked || log?.measuredWeightKg != null
                          }
                          name="reason"
                          aria-label="Alasan koreksi"
                          placeholder="Alasan koreksi"
                          className="rounded border p-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          Simpan
                        </button>
                        <button type="reset">Batal</button>
                      </form>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
      {pager(rows.length)}
    </div>
  );
}
