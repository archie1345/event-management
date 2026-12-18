"use client";

import { useActionState, useMemo, useState } from "react";
import {
  Check,
  Edit3,
  Lock,
  Receipt,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ActionState } from "@/actions/auth-actions";
import {
  checkoutAthleteBatchAction,
  createCompetitionEntryAction,
  deleteDraftEntryAction,
  requestPaidRevisionAction,
} from "@/actions/contingent-actions";
import {
  type AthleteSummaryDTO,
  type CompetitionClassDTO,
  calculateEntryFee,
  checkClassEligibility,
  formatRupiah,
  matchCompetitionClassQuery,
} from "@/lib/taekwondo";

export interface RegisteredEntryViewDTO {
  id: string;
  classId: string;
  classLabel: string;
  discipline: string;
  weighInSessionLabel: string | null;
  teamName: string | null;
  athleteNames: string[];
  calculatedFee: number;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID_LOCKED" | "DISQUALIFIED";
  invoiceNumber: string | null;
}

const initialState: ActionState = {};

export function SmartEntryBuilder({
  athletes,
  classes,
  entries,
  revisionFee,
}: {
  athletes: AthleteSummaryDTO[];
  classes: CompetitionClassDTO[];
  entries: RegisteredEntryViewDTO[];
  revisionFee: number;
}) {
  const [selectedAthleteIds, setSelectedAthleteIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [disciplineFilter, setDisciplineFilter] = useState<string>("ALL");
  const [autoFilterByAthlete, setAutoFilterByAthlete] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [revisingEntryId, setRevisingEntryId] = useState<string | null>(null);
  const [revisionQuery, setRevisionQuery] = useState("");

  const [entryState, createEntryFormAction, entryPending] = useActionState(
    createCompetitionEntryAction,
    initialState
  );
  const [checkoutState, checkoutFormAction, checkoutPending] = useActionState(
    checkoutAthleteBatchAction,
    initialState
  );
  const [revisionState, revisionFormAction, revisionPending] = useActionState(
    requestPaidRevisionAction,
    initialState
  );

  const selectedAthletes = useMemo(
    () => athletes.filter((a) => selectedAthleteIds.includes(a.id)),
    [athletes, selectedAthleteIds]
  );

  const filteredClasses = useMemo(() => {
    return classes
      .map((cls) => {
        const eligibility = checkClassEligibility(cls, selectedAthletes);
        return { cls, ...eligibility };
      })
      .filter(({ cls, eligible }) => {
        if (disciplineFilter !== "ALL" && cls.discipline !== disciplineFilter) {
          return false;
        }
        if (
          autoFilterByAthlete &&
          selectedAthletes.length > 0 &&
          !eligible
        ) {
          return false;
        }
        return matchCompetitionClassQuery(cls, searchQuery);
      })
      .slice(0, 30);
  }, [
    classes,
    selectedAthletes,
    disciplineFilter,
    autoFilterByAthlete,
    searchQuery,
  ]);

  const activeClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId]
  );

  const draftEntries = useMemo(
    () => entries.filter((e) => e.status === "DRAFT"),
    [entries]
  );
  const draftTotal = useMemo(
    () => draftEntries.reduce((sum, item) => sum + item.calculatedFee, 0),
    [draftEntries]
  );

  function toggleAthlete(id: string) {
    setSelectedAthleteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  return (
    <div className="space-y-6">
      {/* Builder Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Pendaftaran Kelas Pertandingan (Smart Search)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pilih 1 atlet (Individual), 2 atlet (Pair), atau 3–5 atlet
              (Beregu / Mixed Team Freestyle), lalu ketik nama kelas secara
              langsung.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={autoFilterByAthlete}
              onChange={(e) => setAutoFilterByAthlete(e.target.checked)}
              className="rounded text-red-600"
            />
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Filter otomatis berdasarkan gender
          </label>
        </div>

        {entryState.error && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {entryState.error}
          </div>
        )}
        {entryState.success && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
            {entryState.success}
          </div>
        )}

        <form action={createEntryFormAction} className="grid lg:grid-cols-12 gap-6">
          {/* Step 1: Pilih Atlet */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                1. Pilih Atlet ({selectedAthleteIds.length} dipilih)
              </span>
              {selectedAthleteIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAthleteIds([])}
                  className="text-xs text-red-600 hover:underline font-medium"
                >
                  Reset pilihan
                </button>
              )}
            </div>

            {athletes.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500">
                Belum ada data atlet. Tambahkan atlet terlebih dahulu di menu{" "}
                <strong>Data Atlet & Berkas</strong>.
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                {athletes.map((ath) => {
                  const checked = selectedAthleteIds.includes(ath.id);
                  return (
                    <div
                      key={ath.id}
                      onClick={() => toggleAthlete(ath.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                        checked
                          ? "border-red-600 bg-red-50/60"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {ath.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {ath.gender === "M" ? "Putra (M)" : "Putri (F)"} •{" "}
                          <strong>{ath.weightKg} kg</strong>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        name="athleteIds"
                        value={ath.id}
                        checked={checked}
                        onChange={() => {}}
                        className="h-4 w-4 rounded text-red-600 pointer-events-none"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Smart Search Kelas */}
          <div className="lg:col-span-7 space-y-3">
            <span className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              2. Cari & Pilih Kelas Pertandingan
            </span>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Ketik langsung: "kyorugi prestasi cadet M-45", "freestyle pair", "pemula putri"...'
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "ALL", label: "Semua Kategori" },
                { key: "KYORUGI", label: "Kyorugi" },
                { key: "POOMSAE_RECOGNIZED", label: "Poomsae Recognized" },
                { key: "POOMSAE_FREESTYLE", label: "Poomsae Freestyle" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setDisciplineFilter(tab.key)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                    disciplineFilter === tab.key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="hidden"
              name="competitionClassId"
              value={selectedClassId}
            />

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {filteredClasses.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">
                  Tidak ada kelas yang sesuai dengan pencarian dan pilihan atlet.
                </div>
              ) : (
                filteredClasses.map(({ cls, eligible, weightMatch, reason }) => {
                  const isSelected = cls.id === selectedClassId;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      className={`w-full text-left p-3 rounded-xl border transition flex items-start justify-between gap-3 ${
                        isSelected
                          ? "border-red-600 bg-red-50/70 ring-1 ring-red-600"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900">
                            {cls.searchLabel}
                          </span>
                          {weightMatch &&
                            cls.discipline === "KYORUGI" &&
                            selectedAthletes.length === 1 && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                Berat Sesuai ({selectedAthletes[0].weightKg} kg)
                              </span>
                            )}
                          {!eligible && reason && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              {reason}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          {cls.weightLabel ? `${cls.weightLabel} • ` : ""}
                          {cls.teamType === "INDIVIDUAL"
                            ? "Individual (1 Atlet)"
                            : `${cls.teamType} (${cls.minAthletes} Atlet)`}
                          {cls.weighInSessionLabel
                            ? ` • Timbang: ${cls.weighInSessionLabel}`
                            : ""}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-extrabold text-slate-900">
                          {formatRupiah(cls.feeAmount)}
                        </div>
                        {isSelected && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-red-600 mt-1">
                            <Check className="w-3.5 h-3.5" /> Dipilih
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {activeClass && activeClass.teamType !== "INDIVIDUAL" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Tim / Regu (Opsional, misal: &quot;Pair A&quot;)
                </label>
                <input
                  name="teamName"
                  type="text"
                  placeholder="Tim Utama A"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-100">
              <div className="text-xs text-slate-600">
                {activeClass ? (
                  <>
                    Estimasi biaya:{" "}
                    <strong className="text-slate-900 text-sm">
                      {formatRupiah(
                        calculateEntryFee(
                          activeClass,
                          selectedAthletes.length || 1
                        )
                      )}
                    </strong>
                  </>
                ) : (
                  "Klik salah satu kelas di atas untuk mendaftarkan."
                )}
              </div>

              <button
                type="submit"
                disabled={
                  entryPending ||
                  !selectedClassId ||
                  selectedAthleteIds.length === 0
                }
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold transition"
              >
                {entryPending
                  ? "Menambahkan..."
                  : "+ Masukkan ke Daftar Pertandingan"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Multi-Batch Checkout Bar */}
      {draftEntries.length > 0 && (
        <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <div>
            <div className="text-xs uppercase tracking-wider text-amber-400 font-bold">
              Siap Checkout ({draftEntries.length} Nomor Pertandingan Draft)
            </div>
            <div className="text-xl font-extrabold mt-0.5">
              Total Batch Ini: {formatRupiah(draftTotal)}
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Anda tetap bisa menambah atlet & membuat invoice batch berikutnya
              kapan saja selama pendaftaran dibuka.
            </p>
          </div>

          <form action={checkoutFormAction}>
            {draftEntries.map((d) => (
              <input key={d.id} type="hidden" name="entryIds" value={d.id} />
            ))}
            <button
              type="submit"
              disabled={checkoutPending}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 font-semibold text-sm transition"
            >
              <Receipt className="w-4 h-4" />
              {checkoutPending
                ? "Membuat Invoice..."
                : "Buat Invoice Pembayaran Batch Ini"}
            </button>
          </form>
        </div>
      )}

      {(checkoutState.error ||
        checkoutState.success ||
        revisionState.error ||
        revisionState.success) && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium border ${
            checkoutState.error || revisionState.error
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {checkoutState.error ??
            revisionState.error ??
            checkoutState.success ??
            revisionState.success}
        </div>
      )}

      {/* Registered Entries List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-base">
            Daftar Nomor Pertandingan Kontingen ({entries.length})
          </h3>
        </div>

        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada nomor pertandingan yang didaftarkan.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <div key={entry.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {entry.classLabel}
                      </span>
                      {entry.status === "DRAFT" && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          Draft (Belum Checkout)
                        </span>
                      )}
                      {entry.status === "AWAITING_PAYMENT" && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          Menunggu Pembayaran ({entry.invoiceNumber})
                        </span>
                      )}
                      {entry.status === "PAID_LOCKED" && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Lock className="w-3 h-3" /> Terkunci & Lunas
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 mt-1">
                      Atlet:{" "}
                      <strong className="text-slate-900">
                        {entry.athleteNames.join(", ")}
                      </strong>
                      {entry.teamName ? ` (${entry.teamName})` : ""}
                    </div>
                    {entry.weighInSessionLabel && (
                      <div className="text-[11px] text-blue-700 mt-1">
                        Jadwal Timbang Badan: {entry.weighInSessionLabel}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-slate-900">
                      {formatRupiah(entry.calculatedFee)}
                    </span>

                    {entry.status === "DRAFT" && (
                      <form action={deleteDraftEntryAction} onSubmit={e=>{if(!window.confirm("Hapus pendaftaran draf ini?")) e.preventDefault()}}>
<input type="hidden" name="confirm" value="yes" />
                        <input type="hidden" name="entryId" value={entry.id} />
                        <button
                          type="submit"
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          title="Hapus Draft"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </form>
                    )}

                    {entry.status === "PAID_LOCKED" && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevisingEntryId(
                            revisingEntryId === entry.id ? null : entry.id
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Ajukan Pindah Kelas
                      </button>
                    )}
                  </div>
                </div>

                {/* Paywall Ganti Data / Pindah Kelas Inline Form */}
                {revisingEntryId === entry.id && (
                  <form
                    action={revisionFormAction}
                    className="mt-4 p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3"
                  >
                    <input type="hidden" name="entryId" value={entry.id} />
                    <div className="text-xs text-amber-900">
                      <strong>Paywall Revisi Data / Pindah Kelas:</strong>{" "}
                      Perubahan kelas setelah data terkunci dikenakan biaya
                      administrasi{" "}
                      <strong>{formatRupiah(revisionFee)}</strong> dan otomatis
                      diterapkan setelah bukti transfer disetujui panitia.
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Cari & Pilih Kelas Tujuan Baru
                        </label>
                        <input
                          type="text"
                          value={revisionQuery}
                          onChange={(e) => setRevisionQuery(e.target.value)}
                          placeholder="Ketik filter kelas baru..."
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs mb-1.5 bg-white"
                        />
                        <select
                          name="targetClassId"
                          required
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                        >
                          <option value="">-- Pilih Kelas Baru --</option>
                          {classes
                            .filter((c) =>
                              matchCompetitionClassQuery(c, revisionQuery)
                            )
                            .slice(0, 40)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.searchLabel}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Alasan Revisi / Pindah Kelas
                        </label>
                        <input
                          name="reason"
                          type="text"
                          required
                          placeholder="Contoh: Berat badan naik ke U-49 kg"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={revisionPending}
                        className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                      >
                        {revisionPending
                          ? "Membuat Tiket..."
                          : `Buat Tiket Revisi (${formatRupiah(revisionFee)})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevisingEntryId(null)}
                        className="px-3 py-2 text-xs text-slate-600"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
