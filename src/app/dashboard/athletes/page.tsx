import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import {
  CreateAthleteForm,
  UpdateAthleteDocsInline,
} from "@/components/athlete-form";
import { athletes, contingents, db } from "@/db";
import { requireSession } from "@/lib/auth";
import { detectAgeGroupLabel } from "@/lib/taekwondo";

export default async function ContingentAthletesPage() {
  const session = await requireSession();
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  if (contingent.status !== "UNLOCKED") {
    redirect("/dashboard");
  }

  const athleteList = await db
    .select()
    .from(athletes)
    .where(eq(athletes.contingentId, contingent.id))
    .orderBy(desc(athletes.createdAt));

  return (
    <div className="space-y-6">
      <CreateAthleteForm />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Daftar Atlet Kontingen ({athleteList.length})
          </h2>
        </div>

        {athleteList.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada atlet yang didaftarkan.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {athleteList.map((ath) => (
              <div key={ath.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {ath.fullName}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {ath.gender === "M" ? "Putra (M)" : "Putri (F)"}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                        {detectAgeGroupLabel(ath.birthDate)}
                      </span>
                      {ath.docStatus === "VERIFIED" && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Berkas Valid
                        </span>
                      )}
                      {ath.docStatus === "PENDING" && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          Menunggu Cek Berkas
                        </span>
                      )}
                      {ath.docStatus === "INCOMPLETE" && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          Berkas Belum Lengkap
                        </span>
                      )}
                      {ath.docStatus === "REJECTED" && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                          Berkas Ditolak
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      TTL: {ath.birthPlace}, {ath.birthDate} • Berat:{" "}
                      <strong className="text-slate-800">
                        {ath.weightKg} kg
                      </strong>{" "}
                      • Tinggi: {ath.heightCm} cm • Sabuk: {ath.beltRank}
                    </div>

                    {ath.docAdminNote && (
                      <div className="mt-2 text-xs text-red-600 font-medium">
                        Catatan Panitia: {ath.docAdminNote}
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      {ath.photoKey ? (
                        <a
                          href={`/api/files/${ath.photoKey}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                        >
                          Pas Foto <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Pas Foto kosong</span>
                      )}
                      <span>•</span>
                      {ath.identityDocKey ? (
                        <a
                          href={`/api/files/${ath.identityDocKey}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                        >
                          Akta/KK <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Akta/KK kosong</span>
                      )}
                      <span>•</span>
                      {ath.beltCertKey ? (
                        <a
                          href={`/api/files/${ath.beltCertKey}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline"
                        >
                          Sertifikat Sabuk <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">
                          Sertifikat Sabuk kosong
                        </span>
                      )}
                    </div>
                  </div>

                  {ath.docStatus !== "VERIFIED" && (
                    <UpdateAthleteDocsInline athleteId={ath.id} />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
