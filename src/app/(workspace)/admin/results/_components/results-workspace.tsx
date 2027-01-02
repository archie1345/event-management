"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Lock, Medal, Pencil, Send, Trophy } from "lucide-react";
import { operate } from "@/actions/live";
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  Select,
  Textarea,
} from "@/components/ui";
import type { UserRole } from "@/lib/auth";

export type ResultMatchRow = {
  id: string;
  version: string;
  arena: string;
  matchNumber: number;
  roundLabel: string;
  classCode: string;
  className: string;
  blueLabel: string;
  blueTeam: string;
  redLabel: string;
  redTeam: string;
  hasBlue: boolean;
  hasRed: boolean;
  winnerCorner: string | null;
  scoreSummary: string | null;
  published: boolean;
};

type Props = {
  eventId: string;
  eventName: string;
  locked: boolean;
  role: UserRole;
  matches: ResultMatchRow[];
  winners: { classCode: string; classId: string | null; name: string | null; team: string | null; locked: boolean; published: boolean }[];
  initialTab: "matches" | "publish";
};

const MATCH_HEADERS = [
  "Partai & Arena",
  "Kelas & Babak",
  "Sudut Biru (Chong)",
  "Sudut Merah (Hong)",
  "Pemenang & Skor",
  "Status",
  "Aksi",
] as const;

const PUBLISH_HEADERS = [
  "Kode & Nama Kelas",
  "Partai Penentu",
  "Juara 1 (Pemenang)",
  "Status Publikasi",
  "Aksi",
] as const;

export function ResultsWorkspace({
  eventId,
  eventName,
  locked,
  role,
  matches,
  winners,
  initialTab,
}: Props) {
  const [activeTab, setActiveTab] = useState<"matches" | "publish">(initialTab);
  const [query, setQuery] = useState("");
  const [arenaFilter, setArenaFilter] = useState("ALL");
  const [scoreModalMatch, setScoreModalMatch] = useState<ResultMatchRow | null>(
    null,
  );
  const [publishModalMatch, setPublishModalMatch] =
    useState<ResultMatchRow | null>(null);

  const isAdmin = role === "ADMIN";
  const canOperate = !locked || role === "ADMIN";

  const arenas = useMemo(() => {
    const set = new Set<string>();
    for (const m of matches) if (m.arena) set.add(m.arena);
    return Array.from(set).sort();
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (arenaFilter !== "ALL" && m.arena !== arenaFilter) return false;
      if (!q) return true;
      return [
        String(m.matchNumber),
        m.arena,
        m.classCode,
        m.className,
        m.roundLabel,
        m.blueLabel,
        m.blueTeam,
        m.redLabel,
        m.redTeam,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [matches, query, arenaFilter]);

  const classSummaries = useMemo(() => {
    const map = new Map<string, ResultMatchRow>();
    for (const m of matches) {
      const existing = map.get(m.classCode);
      const isFinal =
        m.roundLabel.toLowerCase().includes("final") &&
        !m.roundLabel.toLowerCase().includes("semi");
      const existingFinal =
        existing?.roundLabel.toLowerCase().includes("final") &&
        !existing?.roundLabel.toLowerCase().includes("semi");

      if (!existing) map.set(m.classCode, m);
      else if (isFinal && !existingFinal) map.set(m.classCode, m);
      else if (isFinal === existingFinal && m.matchNumber > existing.matchNumber)
        map.set(m.classCode, m);
    }
    const list = Array.from(map.values());
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) =>
      [c.classCode, c.className, c.blueLabel, c.redLabel, c.blueTeam, c.redTeam]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [matches, query]);

  const scoredCount = matches.filter((m) => Boolean(m.winnerCorner)).length;
  const publishedCount = matches.filter((m) => m.published).length;

  return (
    <div className="space-y-5">
      <PageHeader
        overline={`HASIL & PUBLIKASI · ${eventName}`}
        title="Hasil & Publikasi"
        description="Input hasil skor per partai dan publikasikan pemenang per kelas. Hasil yang sudah dipublikasi terkunci dan hanya dapat diubah oleh Admin."
        actions={
          <>
            <Badge
              variant="navy"
              className="!rounded-xl !px-3 !py-1.5 !bg-white border border-[#e0e0e0]"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              {scoredCount}/{matches.length} Partai Selesai
            </Badge>
            <Badge variant="success" className="!rounded-xl !px-3 !py-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {publishedCount} Dipublikasi
            </Badge>
          </>
        }
      />

      <SegmentedTabs
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            value: "matches",
            label: "Input Hasil per Partai",
            icon: <Trophy className="w-4 h-4" />,
          },
          {
            value: "publish",
            label: "Publikasi Pemenang per Kelas",
            icon: <Medal className="w-4 h-4" />,
          },
        ]}
      />

      <section className="panel space-y-4">
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center sm:justify-between">
          <SearchInput
            wrapperClassName="flex-1 max-w-md"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              activeTab === "matches"
                ? "Cari nomor partai, kelas, atlet, atau kontingen…"
                : "Cari kelas atau pemenang…"
            }
          />

          {activeTab === "matches" && arenas.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#616c60] shrink-0">
                Arena:
              </label>
              <Select
                value={arenaFilter}
                onChange={(e) => setArenaFilter(e.target.value)}
                className="!w-auto"
              >
                <option value="ALL">Semua Arena</option>
                {arenas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        {/* TAB 1: Input Hasil per Partai */}
        {activeTab === "matches" &&
          (filteredMatches.length === 0 ? (
            <EmptyState
              message={
                matches.length === 0
                  ? "Belum ada jadwal partai pada event ini. Buat jadwal pertandingan terlebih dahulu di menu Pertandingan."
                  : "Tidak ada partai yang sesuai dengan filter pencarian."
              }
            />
          ) : (
            <DataTable headers={MATCH_HEADERS}>
              {filteredMatches.map((m) => {
                const ready = m.hasBlue && m.hasRed;
                const winnerName =
                  m.winnerCorner === "BLUE"
                    ? m.blueLabel
                    : m.winnerCorner === "RED"
                      ? m.redLabel
                      : null;
                const canEditThis =
                  canOperate && ready && (!m.published || isAdmin);

                return (
                  <tr key={m.id}>
                    <td>
                      <div className="font-bold text-[#20324a]">
                        Partai #{m.matchNumber}
                      </div>
                      <div className="muted text-xs">{m.arena}</div>
                    </td>
                    <td>
                      <div className="font-semibold">{m.classCode}</div>
                      <div className="muted text-xs">{m.roundLabel}</div>
                    </td>
                    <td>
                      <div className="inline-flex items-center gap-1.5">
                        <Badge variant="chong">CHONG</Badge>
                        <span className="font-medium text-sm">
                          {m.blueLabel}
                        </span>
                      </div>
                      {m.blueTeam && (
                        <div className="muted text-xs mt-0.5">{m.blueTeam}</div>
                      )}
                    </td>
                    <td>
                      <div className="inline-flex items-center gap-1.5">
                        <Badge variant="hong">HONG</Badge>
                        <span className="font-medium text-sm">
                          {m.redLabel}
                        </span>
                      </div>
                      {m.redTeam && (
                        <div className="muted text-xs mt-0.5">{m.redTeam}</div>
                      )}
                    </td>
                    <td>
                      {winnerName ? (
                        <div>
                          <Badge
                            variant={m.winnerCorner === "BLUE" ? "info" : "danger"}
                          >
                            {m.winnerCorner === "BLUE" ? "Chong" : "Hong"}:{" "}
                            {winnerName}
                          </Badge>
                          <div className="text-xs font-mono text-slate-600 mt-1">
                            Skor: {m.scoreSummary || "-"}
                          </div>
                        </div>
                      ) : (
                        <span className="muted text-xs">Belum diinput</span>
                      )}
                    </td>
                    <td>
                      {m.published ? (
                        <Badge variant="success">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Dipublikasi
                        </Badge>
                      ) : m.winnerCorner ? (
                        <Badge variant="warning">Draft</Badge>
                      ) : (
                        <Badge variant="neutral">Menunggu</Badge>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!ready ? (
                          <span className="muted text-xs">
                            Peserta belum lengkap
                          </span>
                        ) : m.published && !isAdmin ? (
                          <Badge variant="locked">
                            <Lock className="w-3.5 h-3.5" />
                            Terkunci (Admin)
                          </Badge>
                        ) : (
                          <>
                            {canEditThis && (
                              <Button
                                size="xs"
                                variant={m.published ? "secondary" : "primary"}
                                onClick={() => setScoreModalMatch(m)}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                {m.published
                                  ? "Ubah (Admin)"
                                  : m.winnerCorner
                                    ? "Edit Skor"
                                    : "Input Skor"}
                              </Button>
                            )}
                            {canOperate && m.winnerCorner && !m.published && (
                              <Button
                                size="xs"
                                variant="success"
                                onClick={() => setPublishModalMatch(m)}
                              >
                                <Send className="w-3.5 h-3.5" />
                                Publikasikan
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          ))}

        {/* TAB 2: Publikasi Pemenang per Kelas */}
        {activeTab === "publish" && (
          <>
            <InfoBanner
              tone="navy"
              icon={<Lock className="w-4 h-4" />}
              title="Aturan Publikasi & Penguncian Hasil"
            >
              <p className="text-[#475569]">
                Panitia dan Admin dapat mempublikasikan pemenang kelas yang berstatus <strong>Draft</strong>. Setelah dipublikasikan, data pemenang kelas akan terkunci dan hanya dapat diubah oleh <strong>Admin</strong>.
              </p>
            </InfoBanner>

            {classSummaries.length === 0 ? (
              <EmptyState message="Belum ada data kelas pertandingan yang memiliki partai." />
            ) : (
              <DataTable headers={PUBLISH_HEADERS}>
                {classSummaries.map((c) => {
                  const snapshot = winners.find((winner) => winner.classCode === c.classCode);
                  const canPublishClass = Boolean(c.winnerCorner && /^final$/i.test(c.roundLabel.trim()) && canOperate);
                  const winnerName = snapshot?.published ? snapshot.name :
                    c.winnerCorner === "BLUE"
                      ? c.blueLabel
                      : c.winnerCorner === "RED"
                        ? c.redLabel
                        : null;
                  const winnerTeam = snapshot?.published ? snapshot.team :
                    c.winnerCorner === "BLUE"
                      ? c.blueTeam
                      : c.winnerCorner === "RED"
                        ? c.redTeam
                        : null;
                  const ready = c.hasBlue && c.hasRed;

                  return (
                    <tr key={c.classCode}>
                      <td>
                        <div className="font-bold text-[#20324a]">
                          {c.classCode}
                        </div>
                        <div className="muted text-xs">{c.className}</div>
                      </td>
                      <td>
                        <div className="font-medium text-sm">
                          {c.roundLabel} · Partai #{c.matchNumber}
                        </div>
                        <div className="muted text-xs">{c.arena}</div>
                      </td>
                      <td>
                        {winnerName ? (
                          <div>
                            <div className="font-bold text-sm text-[#333333] inline-flex items-center gap-1.5">
                              <Medal className="w-4 h-4 text-amber-500" />
                              {winnerName}
                            </div>
                            <div className="muted text-xs">
                              {winnerTeam || "-"} · Skor:{" "}
                              {c.scoreSummary || "-"}
                            </div>
                          </div>
                        ) : (
                          <span className="muted text-xs">
                            Belum ada pemenang
                          </span>
                        )}
                      </td>
                      <td>
                        {snapshot?.published ? (
                          <Badge variant="success">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Dipublikasi
                          </Badge>
                        ) : winnerName ? (
                          <Badge variant="warning">Draft Siap Publikasi</Badge>
                        ) : (
                          <Badge variant="neutral">Menunggu Hasil</Badge>
                        )}
                      </td>
                      <td>
                        {snapshot?.locked ? (
                          isAdmin && snapshot.classId ? (
                            <details>
                              <summary>Penguncian Admin</summary>
                              <form action={operate} className="space-y-2">
                                <input type="hidden" name="action" value="unlock-class" />
                                <input type="hidden" name="workspace" value="results" />
                                <input type="hidden" name="eventId" value={eventId} />
                                <input type="hidden" name="id" value={snapshot.classId} />
                                <label className="form-field">Alasan<input name="reason" required /></label>
                                <Button type="submit" size="xs" variant="secondary">Buka Kunci</Button>
                              </form>
                            </details>
                          ) : <Badge variant="locked">Terkunci</Badge>
                        ) : canPublishClass ? (
                          <Button size="xs" onClick={() => setPublishModalMatch(c)}>
                            <Send className="w-3.5 h-3.5" /> Publikasikan &amp; Kunci
                          </Button>
                        ) : ready && canOperate ? (
                          <Button
                            size="xs"
                            variant="secondary"
                            onClick={() => setScoreModalMatch(c)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Input Hasil
                          </Button>
                        ) : (
                          <span className="muted text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </DataTable>
            )}
          </>
        )}
      </section>

      {/* Modal 1: Input / Koreksi Skor Partai */}
      <Modal
        open={Boolean(scoreModalMatch)}
        onClose={() => setScoreModalMatch(null)}
        title={
          scoreModalMatch
            ? `Input Hasil · Partai #${scoreModalMatch.matchNumber}`
            : "Input Hasil Partai"
        }
        subtitle={
          scoreModalMatch
            ? `${scoreModalMatch.classCode} · ${scoreModalMatch.roundLabel} · ${scoreModalMatch.arena}`
            : undefined
        }
      >
        {scoreModalMatch && (
          <form action={operate} className="space-y-4">
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="workspace" value="results" />
            <input type="hidden" name="action" value="score" />
            <input type="hidden" name="id" value={scoreModalMatch.id} />
            <input
              type="hidden"
              name="version"
              value={scoreModalMatch.version}
            />
            <input type="hidden" name="confirm" value="yes" />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                <Badge variant="chong">CHONG (BIRU)</Badge>
                <p className="font-bold text-sm text-slate-900 mt-1.5">
                  {scoreModalMatch.blueLabel}
                </p>
                <p className="text-xs text-slate-600">
                  {scoreModalMatch.blueTeam || "-"}
                </p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                <Badge variant="hong">HONG (MERAH)</Badge>
                <p className="font-bold text-sm text-slate-900 mt-1.5">
                  {scoreModalMatch.redLabel}
                </p>
                <p className="text-xs text-slate-600">
                  {scoreModalMatch.redTeam || "-"}
                </p>
              </div>
            </div>

            <FormField label="Pemenang Partai" required>
              <Select
                name="winner"
                required
                defaultValue={scoreModalMatch.winnerCorner ?? ""}
              >
                <option value="">Pilih pemenang…</option>
                <option value="BLUE">
                  Chong (Biru) — {scoreModalMatch.blueLabel}
                </option>
                <option value="RED">
                  Hong (Merah) — {scoreModalMatch.redLabel}
                </option>
                {isAdmin && scoreModalMatch.winnerCorner && (
                  <option value="CLEAR">Batalkan / Reset Hasil (Admin)</option>
                )}
              </Select>
            </FormField>

            <FormField
              label="Ringkasan Skor"
              hint="mis. 2-0, 14-8, PTF"
              required
            >
              <Input
                name="score"
                type="text"
                required
                defaultValue={scoreModalMatch.scoreSummary ?? ""}
                placeholder="Contoh: 2-0 (12-4, 10-3)"
              />
            </FormField>

            {(scoreModalMatch.winnerCorner ||
              scoreModalMatch.published ||
              locked) && (
              <FormField label="Alasan Koreksi" required>
                <Textarea
                  name="reason"
                  required
                  rows={2}
                  placeholder="Jelaskan alasan perubahan hasil pertandingan…"
                />
              </FormField>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="secondary"
                onClick={() => setScoreModalMatch(null)}
              >
                Batal
              </Button>
              <Button type="submit">Simpan Hasil Partai</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 2: Konfirmasi Publikasi */}
      <Modal
        open={Boolean(publishModalMatch)}
        onClose={() => setPublishModalMatch(null)}
        title="Publikasikan Hasil & Pemenang"
        subtitle={
          publishModalMatch
            ? `${publishModalMatch.classCode} · Partai #${publishModalMatch.matchNumber}`
            : undefined
        }
        maxWidth="max-w-md"
      >
        {publishModalMatch && (
          <form action={operate} className="space-y-4">
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="workspace" value="results" />
            <input type="hidden" name="action" value={activeTab === "publish" ? "publish-class" : "publish"} />
            <input type="hidden" name="id" value={publishModalMatch.id} />
            <input
              type="hidden"
              name="version"
              value={publishModalMatch.version}
            />
            <input type="hidden" name="confirm" value="yes" />
            {locked && <label className="form-field">Alasan Override Admin<input name="reason" required /></label>}

            <InfoBanner tone="warning" title="Perhatian sebelum publikasi">
              <p>
                Pemenang{" "}
                <strong>
                  {publishModalMatch.winnerCorner === "BLUE"
                    ? publishModalMatch.blueLabel
                    : publishModalMatch.redLabel}
                </strong>{" "}
                (Skor: {publishModalMatch.scoreSummary || "-"}) akan dipublikasikan secara resmi.
              </p>
              <p className="mt-1">
                Setelah dipublikasikan, data ini akan <strong>terkunci</strong> bagi Panitia dan hanya dapat diubah oleh Admin.
              </p>
            </InfoBanner>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="secondary"
                onClick={() => setPublishModalMatch(null)}
              >
                Batal
              </Button>
              <Button type="submit" variant="success">
                <Send className="w-4 h-4" />
                Ya, Publikasikan
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
