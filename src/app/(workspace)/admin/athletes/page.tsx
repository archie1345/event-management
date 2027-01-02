import LiveWorkspace from "../live/_components/workspace";
import { Dialog } from "@/components/ui/dialog";
import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Check, ExternalLink, X } from "lucide-react";
import { verifyAthleteDocsAction } from "@/actions/admin-actions";
import { athletes, contingents, db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { allowed } from "@/lib/tournament";
import { listing, StatusBadge, type Params } from "../_lib/list";

export default async function AdminAthletesVerificationPage(props: Params) {
  const staff = await requireStaffSession();
  if ((await props.searchParams).tab === "transfer") return <LiveWorkspace searchParams={props.searchParams} transferOnly />;
  const canVerify = allowed(staff.role, "verify");
  const { event, id, q, like, status, filters, pager, offset } =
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
      <div className="page-head">
        <div>
          <p className="overline">
            ATLET & OFISIAL · {event?.name ?? "PENYELENGGARA"}
          </p>
          <h1 className="mt-1">Data & Berkas Atlet</h1>
          <p className="muted text-sm mt-1">
            Periksa kelengkapan dokumen atlet, buka profil untuk melihat ID
            impor dan riwayat mutasi tim.
          </p>
        </div>
        <div className="row-actions">
          <Link
            className="btn-secondary"
            href={`/admin/athletes?tab=transfer&event=${id}`}
          >
            Mutasi Tim Atlet
          </Link>
        </div>
      </div>

      <section className="panel">
        {filters(
          ["PENDING", "INCOMPLETE", "VERIFIED", "REJECTED"],
          "",
          "Cari nama atlet atau kontingen…",
        )}

        {event?.locked && staff.role !== "ADMIN" && (
          <div className="alert-error mb-4" role="status">
            Event terkunci pada H+1. Perubahan data atau status verifikasi atlet
            hanya dapat dilakukan oleh Admin.
          </div>
        )}

        {rows.length === 0 ? (
          <div className="empty-state">
            {q || status
              ? "Tidak ada data atlet yang sesuai dengan filter aktif."
              : "Belum ada atlet terdaftar pada event ini."}
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Atlet</th>
                  <th>Tim Diwakili (Event)</th>
                  <th>Profil & Sabuk</th>
                  <th>Dokumen Berkas</th>
                  <th>Status</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 20).map(({ ath, ctg, represented }) => {
                  const editable =
                    canVerify &&
                    (!event?.locked || staff.role === "ADMIN");
                  return (
                    <tr key={ath.id}>
                      <td>
                        <Link
                          className="accent"
                          href={`/admin/athletes/${ath.id}?event=${id}`}
                        >
                          {ath.fullName}
                        </Link>
                        <div className="muted text-xs">
                          {ath.gender === "M" ? "Putra (M)" : "Putri (F)"}
                        </div>
                      </td>
                      <td>
                        <strong>{represented ?? ctg.name}</strong>
                        {represented && represented !== ctg.name && (
                          <div className="muted text-xs">
                            Pendaftar awal: {ctg.name}
                          </div>
                        )}
                      </td>
                      <td>
                        <div>
                          Sabuk: <strong>{ath.beltRank}</strong> ·{" "}
                          {ath.weightKg} kg
                        </div>
                        {canVerify && (
                          <div className="muted text-xs">
                            TTL: {ath.birthPlace}, {ath.birthDate}
                          </div>
                        )}
                      </td>
                      <td className="cell-wrap">
                        {canVerify ? (
                          <div className="flex flex-wrap gap-2 text-xs">
                            {ath.photoKey ? (
                              <a
                                href={`/api/files/${ath.photoKey}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 accent"
                              >
                                Foto <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="muted">Foto —</span>
                            )}
                            {ath.identityDocKey ? (
                              <a
                                href={`/api/files/${ath.identityDocKey}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 accent"
                              >
                                Akta/KK <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="muted">Akta/KK —</span>
                            )}
                            {ath.beltCertKey ? (
                              <a
                                href={`/api/files/${ath.beltCertKey}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 accent"
                              >
                                Sabuk <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="muted">Sabuk —</span>
                            )}
                          </div>
                        ) : (
                          <span className="muted text-xs">Terbatas</span>
                        )}
                        {ath.docAdminNote && (
                          <div className="muted text-xs mt-1">
                            Catatan: {ath.docAdminNote}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge value={ath.docStatus} />
                      </td>
                      <td>
                        <div className="space-y-2">
                          <Link
                            className="btn-secondary !py-1 !px-2.5 !min-h-[32px] !text-xs"
                            href={`/admin/athletes/${ath.id}?event=${id}`}
                          >
                            Profil & Riwayat Mutasi
                          </Link>
                          {editable && (
                            <Dialog
                              title="Ubah verifikasi berkas"
                              label={<> Ubah verifikasi berkas </>}
                              className="btn-secondary"
                            >
                              <form
                                action={verifyAthleteDocsAction}
                                className="grid gap-2 pt-2 min-w-[230px]"
                              >
                                <input
                                  type="hidden"
                                  name="athleteId"
                                  value={ath.id}
                                />
                                {event?.locked && (
                                  <input
                                    name="reason"
                                    required
                                    aria-label="Alasan override Admin"
                                    placeholder="Alasan override Admin (wajib)…"
                                  />
                                )}
                                <input
                                  aria-label="Catatan verifikasi"
                                  name="docAdminNote"
                                  type="text"
                                  defaultValue={ath.docAdminNote ?? ""}
                                  placeholder="Catatan bila berkas ditolak…"
                                />
                                <div className="row-actions">
                                  <button
                                    type="submit"
                                    name="decision"
                                    value="VERIFIED"
                                    className="primary"
                                  >
                                    <Check aria-hidden="true" />
                                    Valid
                                  </button>
                                  <button
                                    type="submit"
                                    name="decision"
                                    value="REJECTED"
                                    className="btn-danger"
                                  >
                                    <X aria-hidden="true" />
                                    Tolak
                                  </button>
                                </div>
                              </form>
                            </Dialog>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </RecordTable>
          </div>
        )}
        {pager(rows.length)}
      </section>
    </div>
  );
}
