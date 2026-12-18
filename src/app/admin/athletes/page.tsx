import { listing, type Params } from "../list";
import { sql } from "drizzle-orm";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Check, ExternalLink, X } from "lucide-react";
import { verifyAthleteDocsAction } from "@/actions/admin-actions";
import { athletes, contingents, db } from "@/db";
import { requireStaffSession } from "@/lib/auth";

export default async function AdminAthletesVerificationPage(props: Params) {
  const staff = await requireStaffSession();
  const { event, id, like, status, filters, pager, offset } =
    await listing(props);

  const rows = await db
    .select({
      ath: athletes,
      ctg: contingents,
      represented: sql<string>`(select t.name from tournament.roster r join contingents t on t.id=r.represented where r.athlete_id=athletes.id)`,
    })
    .from(athletes)
    .innerJoin(contingents, eq(athletes.contingentId, contingents.id))
    .where(
      sql`contingents.event_id=${id} and concat_ws(' ',athletes.full_name,contingents.name,(select t.name from tournament.roster r join contingents t on t.id=r.represented where r.athlete_id=athletes.id)) ilike ${like} and (${!status} or athletes.doc_status::text=${status})`,
    )
    .limit(21)
    .offset(offset)
    .orderBy(desc(athletes.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Validasi Kelengkapan Berkas Atlet
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Periksa kecocokan tanggal lahir di Akta/KK serta tingkatan sabuk di
          sertifikat Geup/DAN.
        </p>
      </div>

      {filters(["PENDING", "INCOMPLETE", "VERIFIED", "REJECTED"])}
      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Belum ada data atlet terdaftar.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.slice(0, 20).map(({ ath, ctg, represented }) => (
            <div
              key={ath.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      <Link
                        className="accent"
                        href={"/admin/athletes/" + ath.id + "?event=" + id}
                      >
                        {ath.fullName}
                      </Link>
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      ({represented ?? ctg.name})
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        ath.docStatus === "VERIFIED"
                          ? "bg-emerald-50 text-emerald-700"
                          : ath.docStatus === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : ath.docStatus === "REJECTED"
                              ? "bg-red-50 text-red-700"
                              : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {ath.docStatus}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 mt-1">
                    {ath.gender === "M" ? "Putra" : "Putri"} • TTL:{" "}
                    {ath.birthPlace}, <strong>{ath.birthDate}</strong> • Berat:{" "}
                    {ath.weightKg} kg • Sabuk: <strong>{ath.beltRank}</strong>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs">
                    {ath.photoKey ? (
                      <a
                        href={`/api/files/${ath.photoKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                      >
                        Pas Foto <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">Pas Foto belum ada</span>
                    )}

                    {ath.identityDocKey ? (
                      <a
                        href={`/api/files/${ath.identityDocKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                      >
                        Akta / KK <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">Akta/KK belum ada</span>
                    )}

                    {ath.beltCertKey ? (
                      <a
                        href={`/api/files/${ath.beltCertKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                      >
                        Sertifikat Sabuk <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">
                        Sertifikat Sabuk belum ada
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {(!event?.locked || staff.role === "SUPER_ADMIN") && (
                <form
                  action={verifyAthleteDocsAction}
                  className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5"
                >
                  {event?.locked && (
                    <label>
                      Alasan perubahan SU
                      <input name="reason" required />
                    </label>
                  )}
                  <input type="hidden" name="athleteId" value={ath.id} />
                  <input
                    aria-label="Catatan"
                    name="docAdminNote"
                    type="text"
                    defaultValue={ath.docAdminNote ?? ""}
                    placeholder="Catatan bila berkas kurang jelas / ditolak..."
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    name="decision"
                    value="VERIFIED"
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Valid
                  </button>
                  <button
                    type="submit"
                    name="decision"
                    value="REJECTED"
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                  >
                    <X className="w-3.5 h-3.5" />
                    Tolak
                  </button>
                  <button type="reset">Batal</button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
      {pager(rows.length)}
    </div>
  );
}
