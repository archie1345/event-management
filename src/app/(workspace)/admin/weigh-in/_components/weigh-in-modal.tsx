"use client";

import { useState } from "react";
import { Scale } from "lucide-react";
import { recordWeighInAction } from "@/actions/admin-actions";
import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  Textarea,
} from "@/components/ui";

type WeighInModalTriggerProps = {
  eventId: string;
  entryId: string;
  athleteId: string;
  athleteName: string;
  contingentName: string;
  classCode: string;
  weightLabel: string;
  registeredWeightKg: number;
  version: string;
  measuredWeightKg: number | null;
  currentResult: string | null;
  locked: boolean;
};

export function WeighInModalTrigger({
  eventId,
  entryId,
  athleteId,
  athleteName,
  contingentName,
  classCode,
  weightLabel,
  registeredWeightKg,
  version,
  measuredWeightKg,
  currentResult,
  locked,
}: WeighInModalTriggerProps) {
  const [open, setOpen] = useState(false);
  const [attemptsMode, setAttemptsMode] = useState<"1" | "2">("2");
  const [weight1, setWeight1] = useState(
    measuredWeightKg != null ? String(measuredWeightKg) : "",
  );
  const [weight2, setWeight2] = useState("");
  const [result, setResult] = useState(
    currentResult && currentResult !== "NOT_CHECKED" ? currentResult : "",
  );

  const hasSavedWeight = measuredWeightKg != null;
  const effectiveWeight =
    attemptsMode === "2" && weight2.trim() !== "" ? weight2 : weight1;

  return (
    <>
      <Button
        size="xs"
        variant={hasSavedWeight ? "secondary" : "primary"}
        onClick={() => setOpen(true)}
      >
        <Scale className="w-3.5 h-3.5" />
        {hasSavedWeight ? "Koreksi Timbang" : "Input Timbang"}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          hasSavedWeight
            ? "Koreksi Hasil Timbang Badan"
            : "Input Timbang Badan"
        }
        subtitle={`${athleteName} · ${classCode}`}
        maxWidth="max-w-lg"
      >
        <form action={recordWeighInAction} className="space-y-4">
          <input type="hidden" name="version" value={version} />
          <input type="hidden" name="eventId" value={eventId} />
          <input type="hidden" name="entryId" value={entryId} />
          <input type="hidden" name="athleteId" value={athleteId} />
          <input type="hidden" name="measuredWeightKg" value={effectiveWeight} />

          <InfoBanner tone="navy">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#20324a] text-sm">
                {athleteName}
              </span>
              <Badge variant="navy" className="!bg-white !rounded-md">
                {classCode}
              </Badge>
            </div>
            <p className="text-[#475569] mt-1">
              {contingentName} · {weightLabel} · Berat Daftar:{" "}
              <strong>{registeredWeightKg} kg</strong>
            </p>
          </InfoBanner>

          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#20324a]">
                Mode Percobaan Timbang
              </p>
              <p className="text-[11px] text-[#616c60]">
                Dapat disesuaikan (1× atau 2× timbang) sesuai Pengaturan Event.
              </p>
            </div>
            <SegmentedTabs
              size="sm"
              value={attemptsMode}
              onChange={setAttemptsMode}
              items={[
                { value: "1", label: "1× Timbang" },
                { value: "2", label: "2× Timbang" },
              ]}
            />
          </div>

          <div
            className={`grid gap-3 ${attemptsMode === "2" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}
          >
            <FormField label="Timbang 1 (kg)" required>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                max="499.99"
                required
                value={weight1}
                onChange={(e) => setWeight1(e.target.value)}
                placeholder="Contoh: 54.20"
              />
            </FormField>

            {attemptsMode === "2" && (
              <FormField label="Timbang 2 (kg)" hint="Opsional">
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="499.99"
                  value={weight2}
                  onChange={(e) => setWeight2(e.target.value)}
                  placeholder="Isi jika timbang ulang…"
                />
              </FormField>
            )}
          </div>

          {effectiveWeight && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs flex items-center justify-between">
              <span className="text-slate-600">
                Berat final yang akan dicatat:
              </span>
              <strong className="text-[#20324a] font-mono">
                {effectiveWeight} kg
                {attemptsMode === "2" && weight2.trim() !== ""
                  ? " (Timbang 2)"
                  : " (Timbang 1)"}
              </strong>
            </div>
          )}

          <FormField label="Status Hasil Timbang" required>
            <Select
              name="result"
              required
              value={result}
              onChange={(e) => setResult(e.target.value)}
            >
              <option value="">Pilih status…</option>
              <option value="PASSED">Lolos (Pass)</option>
              <option value="OVERWEIGHT">Overweight</option>
              <option value="UNDERWEIGHT">Underweight</option>
              <option value="DISQUALIFIED">Diskualifikasi</option>
            </Select>
          </FormField>

          {(hasSavedWeight || locked) && (
            <div className="space-y-3 pt-1">
              <FormField
                label={
                  locked
                    ? "Alasan Override Admin"
                    : "Alasan Koreksi Berat Tersimpan"
                }
                required
              >
                <Textarea
                  name="reason"
                  required
                  rows={2}
                  placeholder="Jelaskan alasan koreksi hasil timbang badan…"
                />
              </FormField>

              {hasSavedWeight && (
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    name="confirm"
                    required
                    className="w-4 h-4 accent-[#20324a]"
                  />
                  <span>
                    Saya mengonfirmasi koreksi hasil timbang badan atlet ini.
                  </span>
                </label>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit">
              {hasSavedWeight ? "Simpan Koreksi" : "Simpan Hasil Timbang"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
