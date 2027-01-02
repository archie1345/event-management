"use client";

import { useActionState, useMemo, useState } from "react";
import { Check, Edit3, Lock, Receipt, Trash2 } from "lucide-react";
import type { ActionState } from "@/actions/auth-actions";
import {
  checkoutAthleteBatchAction,
  createCompetitionEntryAction,
  deleteDraftEntryAction,
  requestPaidRevisionAction,
} from "@/actions/contingent-actions";
import {
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Modal,
  SearchInput,
  SegmentedTabs,
  Select,
} from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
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

const DISCIPLINE_TABS = [
  { value: "ALL", label: "Semua" },
  { value: "KYORUGI", label: "Kyorugi" },
  { value: "POOMSAE_RECOGNIZED", label: "Poomsae Recognized" },
  { value: "POOMSAE_FREESTYLE", label: "Poomsae Freestyle" },
] as const;

type DisciplineTab = (typeof DISCIPLINE_TABS)[number]["value"];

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
  const [disciplineFilter, setDisciplineFilter] =
    useState<DisciplineTab>("ALL");
  const [autoFilterByAthlete, setAutoFilterByAthlete] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [revisingEntry, setRevisingEntry] =
    useState<RegisteredEntryViewDTO | null>(null);
  const [revisionQuery, setRevisionQuery] = useState("");

  const [entryState, createEntryFormAction, entryPending] = useActionState(
    createCompetitionEntryAction,
    initialState,
  );
  const [checkoutState, checkoutFormAction, checkoutPending] = useActionState(
    checkoutAthleteBatchAction,
    initialState,
  );
  const [revisionState, revisionFormAction, revisionPending] = useActionState(
    requestPaidRevisionAction,
    initialState,
  );

  const selectedAthletes = useMemo(
    () => athletes.filter((a) => selectedAthleteIds.includes(a.id)),
    [athletes, selectedAthleteIds],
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
        if (autoFilterByAthlete && selectedAthletes.length > 0 && !eligible) {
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
    [classes, selectedClassId],
  );

  const draftEntries = useMemo(
    () => entries.filter((e) => e.status === "DRAFT"),
    [entries],
  );
  const draftTotal = useMemo(
    () => draftEntries.reduce((sum, item) => sum + item.calculatedFee, 0),
    [draftEntries],
  );

  function toggleAthlete(id: string) {
    setSelectedAthleteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="space-y-5">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>Pendaftaran Kelas Pertandingan</h2>
            <p className="text-xs muted mt-0.5">
              Pilih 1 atlet (Individual), 2 atlet (Pair), atau 3–5 atlet
              (Beregu / Mixed Team), lalu pilih kelas.
            </p>
          </div>
          <label className="checkbox-row text-xs bg-[var(--color-canvas)] border border-[var(--color-border)] px-3 py-1.5 rounded-md">
            <input
              type="checkbox"
              checked={autoFilterByAthlete}
              onChange={(e) => setAutoFilterByAthlete(e.target.checked)}
            />
            <span>Filter otomatis sesuai gender</span>
          </label>
        </div>

        {entryState.error && (
          <InfoBanner tone="danger" role="alert">
            {entryState.error}
          </InfoBanner>
        )}
        {entryState.success && (
          <InfoBanner tone="success" role="status">
            {entryState.success}
          </InfoBanner>
        )}

        <form
          action={createEntryFormAction}
          className="grid lg:grid-cols-12 gap-5"
        >
          {/* Step 1: Pilih Atlet */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="overline">
                1. PILIH ATLET ({selectedAthleteIds.length} DIPILIH)
              </span>
              {selectedAthleteIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAthleteIds([])}
                  className="text-xs accent cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {athletes.length === 0 ? (
              <EmptyState message="Belum ada atlet. Tambahkan atlet terlebih dahulu di menu Data & Berkas Atlet." />
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                {athletes.map((ath) => {
                  const checked = selectedAthleteIds.includes(ath.id);
                  return (
                    <div
                      key={ath.id}
                      onClick={() => toggleAthlete(ath.id)}
                      className={`p-3 rounded-lg border cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                        checked
                          ? "border-[var(--color-accent)] bg-[#edf3fa]"
                          : "border-[var(--color-border)] hover:bg-[var(--color-canvas)] bg-[var(--color-surface)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">
                          {ath.fullName}
                        </div>
                        <div className="text-xs muted tabular-nums">
                          {ath.gender === "M" ? "Putra (M)" : "Putri (F)"} ·{" "}
                          <strong>{ath.weightKg} kg</strong> · {ath.beltRank}
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        name="athleteIds"
                        value={ath.id}
                        checked={checked}
                        onChange={() => {}}
                        className="size-4 shrink-0 pointer-events-none accent-[var(--color-accent)]"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Smart Search Kelas */}
          <div className="lg:col-span-7 space-y-3">
            <span className="overline block">
              2. CARI & PILIH KELAS PERTANDINGAN
            </span>

            <SearchInput
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Ketik: "kyorugi prestasi cadet M-45", "freestyle pair", "pemula putri"…'
            />

            <SegmentedTabs
              size="sm"
              items={DISCIPLINE_TABS}
              value={disciplineFilter}
              onChange={setDisciplineFilter}
            />

            <input
              type="hidden"
              name="competitionClassId"
              value={selectedClassId}
            />

            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {filteredClasses.length === 0 ? (
                <EmptyState message="Tidak ada kelas yang sesuai dengan filter dan pilihan atlet." />
              ) : (
                filteredClasses.map(({ cls, eligible, weightMatch, reason }) => {
                  const isSelected = cls.id === selectedClassId;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? "border-[var(--color-accent)] bg-[#edf3fa]"
                          : "border-[var(--color-border)] hover:bg-[var(--color-canvas)] bg-[var(--color-surface)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold">
                            {cls.searchLabel}
                          </span>
                          {weightMatch &&
                            cls.discipline === "KYORUGI" &&
                            selectedAthletes.length === 1 && (
                              <Badge variant="success">
                                Berat Sesuai ({selectedAthletes[0].weightKg} kg)
                              </Badge>
                            )}
                          {!eligible && reason && (
                            <Badge variant="warning">{reason}</Badge>
                          )}
                        </div>
                        <div className="text-xs muted mt-1">
                          {cls.weightLabel ? `${cls.weightLabel} · ` : ""}
                          {cls.teamType === "INDIVIDUAL"
                            ? "Individual (1 Atlet)"
                            : `${cls.teamType} (${cls.minAthletes} Atlet)`}
                          {cls.weighInSessionLabel
                            ? ` · ${cls.weighInSessionLabel}`
                            : ""}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold tabular-nums">
                          {formatRupiah(cls.feeAmount)}
                        </div>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent)] mt-1">
                            <Check className="w-3.5 h-3.5" strokeWidth={2} />
                            Dipilih
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {activeClass && activeClass.teamType !== "INDIVIDUAL" && (
              <FormField label="Nama Tim / Regu" hint="Opsional, misal Pair A">
                <Input name="teamName" type="text" placeholder="Tim Utama A" />
              </FormField>
            )}

            <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)]">
              <div className="text-xs muted tabular-nums">
                {activeClass ? (
                  <>
                    Estimasi biaya:{" "}
                    <strong className="text-sm text-[var(--color-ink)]">
                      {formatRupiah(
                        calculateEntryFee(
                          activeClass,
                          selectedAthletes.length || 1,
                        ),
                      )}
                    </strong>
                  </>
                ) : (
                  "Pilih atlet dan kelas pertandingan di atas."
                )}
              </div>

              <Button
                type="submit"
                disabled={
                  entryPending ||
                  !selectedClassId ||
                  selectedAthleteIds.length === 0
                }
              >
                {entryPending ? "Menambahkan…" : "+ Tambah ke Draf"}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      {/* Multi-Batch Checkout Bar */}
      {draftEntries.length > 0 && (
        <div className="rounded-lg bg-[var(--color-accent)] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider font-semibold text-white/80 tabular-nums">
              SIAP CHECKOUT · {draftEntries.length} NOMOR PERTANDINGAN DRAF
            </p>
            <p className="text-2xl font-bold mt-0.5 tabular-nums">
              Total Batch: {formatRupiah(draftTotal)}
            </p>
          </div>

          <Dialog
            title="Checkout Multi-Batch"
            label="Checkout Batch Ini"
            className="btn-secondary"
          >
            <div className="space-y-4">
              <p className="text-sm tabular-nums">
                Buat tagihan pembayaran untuk{" "}
                <strong>{draftEntries.length} nomor pertandingan</strong> senilai{" "}
                <strong>{formatRupiah(draftTotal)}</strong>?
              </p>
              <form action={checkoutFormAction} className="flex justify-end">
                {draftEntries.map((d) => (
                  <input key={d.id} type="hidden" name="entryIds" value={d.id} />
                ))}
                <Button type="submit" disabled={checkoutPending}>
                  <Receipt className="w-4 h-4" strokeWidth={1.75} />
                  {checkoutPending ? "Membuat Tagihan…" : "Buat Invoice Batch"}
                </Button>
              </form>
            </div>
          </Dialog>
        </div>
      )}

      {(checkoutState.error || revisionState.error) && (
        <InfoBanner tone="danger" role="alert">
          {checkoutState.error ?? revisionState.error}
        </InfoBanner>
      )}
      {(checkoutState.success || revisionState.success) && (
        <InfoBanner tone="success" role="status">
          {checkoutState.success ?? revisionState.success}
        </InfoBanner>
      )}

      {/* Registered Entries Table (Figma DataTable with Sorting) */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2>Daftar Nomor Pertandingan ({entries.length})</h2>
        </div>

        {entries.length === 0 ? (
          <EmptyState message="Belum ada nomor pertandingan yang didaftarkan." />
        ) : (
          <DataTable
            headers={[
              "Kelas Pertandingan",
              "Atlet / Tim",
              "Sesi Timbang",
              "Biaya",
              "Status",
              "Aksi",
            ]}
          >
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td>
                  <strong>{entry.classLabel}</strong>
                </td>
                <td>
                  <span className="font-medium">
                    {entry.athleteNames.join(", ")}
                  </span>
                  {entry.teamName && (
                    <div className="text-xs muted">Regu: {entry.teamName}</div>
                  )}
                </td>
                <td className="text-xs">
                  {entry.weighInSessionLabel ?? "—"}
                </td>
                <td className="font-semibold tabular-nums">
                  {formatRupiah(entry.calculatedFee)}
                </td>
                <td>
                  {entry.status === "DRAFT" && (
                    <Badge variant="neutral">Draf</Badge>
                  )}
                  {entry.status === "AWAITING_PAYMENT" && (
                    <Badge variant="warning">
                      Menunggu Bayar ({entry.invoiceNumber})
                    </Badge>
                  )}
                  {entry.status === "PAID_LOCKED" && (
                    <Badge variant="success">
                      <Lock className="w-3 h-3" strokeWidth={1.75} />
                      Lunas & Terkunci
                    </Badge>
                  )}
                  {entry.status === "DISQUALIFIED" && (
                    <Badge variant="danger">Diskualifikasi</Badge>
                  )}
                </td>
                <td>
                  {entry.status === "DRAFT" && (
                    <form
                      action={deleteDraftEntryAction}
                      onSubmit={(e) => {
                        if (!window.confirm("Hapus pendaftaran draf ini?")) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <input type="hidden" name="confirm" value="yes" />
                      <input type="hidden" name="entryId" value={entry.id} />
                      <button
                        type="submit"
                        className="btn-danger !min-h-[32px] !px-2.5 !py-1 !text-xs"
                        title="Hapus Draf"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    </form>
                  )}

                  {entry.status === "PAID_LOCKED" && (
                    <Button
                      size="xs"
                      variant="secondary"
                      onClick={() => setRevisingEntry(entry)}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Pindah Kelas
                    </Button>
                  )}

                  {entry.status !== "DRAFT" &&
                    entry.status !== "PAID_LOCKED" && (
                      <span className="text-xs muted">—</span>
                    )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>

      {revisingEntry && (
        <Modal
          open
          title="Tiket Revisi / Pindah Kelas"
          subtitle={revisingEntry.classLabel}
          onClose={() => setRevisingEntry(null)}
        >
          <form action={revisionFormAction} className="space-y-4">
            <input type="hidden" name="entryId" value={revisingEntry.id} />
            <InfoBanner tone="warning">
              Perubahan kelas setelah status Lunas & Terkunci dikenakan biaya
              administrasi <strong className="tabular-nums">{formatRupiah(revisionFee)}</strong> dan
              otomatis berlaku setelah pembayaran diverifikasi panitia.
            </InfoBanner>

            <FormField label="Filter Daftar Kelas Baru">
              <Input
                type="text"
                value={revisionQuery}
                onChange={(e) => setRevisionQuery(e.target.value)}
                placeholder="Ketik kata kunci kelas tujuan…"
              />
            </FormField>

            <FormField label="Pilih Kelas Tujuan Baru" required>
              <Select name="targetClassId" required>
                <option value="">-- Pilih Kelas Baru --</option>
                {classes
                  .filter((c) => matchCompetitionClassQuery(c, revisionQuery))
                  .slice(0, 50)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.searchLabel}
                    </option>
                  ))}
              </Select>
            </FormField>

            <FormField label="Alasan Revisi / Pindah Kelas" required>
              <Input
                name="reason"
                type="text"
                required
                placeholder="Contoh: Berat badan naik ke kelas berikutnya"
              />
            </FormField>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRevisingEntry(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={revisionPending}>
                {revisionPending
                  ? "Membuat Tiket…"
                  : `Buat Tiket Revisi (${formatRupiah(revisionFee)})`}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
