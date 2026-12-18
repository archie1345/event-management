import { desc, eq } from "drizzle-orm";
import { Check, ExternalLink, X } from "lucide-react";
import { verifyAthleteDocsAction } from "@/actions/admin-actions";
import { athletes, contingents, db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { detectAgeGroupLabel } from "@/lib/taekwondo";

export default async function AdminAthletesVerificationPage() {
  await requireStaffSession(["SUPER_ADMIN", "ADMIN_VERIFIKASI"]);

  const rows = await db
    .select({
      ath: athletes,
      ctg: contingents,
    })
    .from(athletes)
    .innerJoin(contingents, eq(athletes.contingentId, contingents.id))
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

      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Belum ada data atlet terdaftar.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map(({ ath, ctg }) => (
            <div
              key={ath.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {ath.fullName}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      ({ctg.name})
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                      {detectAgeGroupLabel(ath.birthDate)}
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

              <form
                action={verifyAthleteDocsAction}
                className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5"
              >
                <input type="hidden" name="athleteId" value={ath.id} />
                <input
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
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
