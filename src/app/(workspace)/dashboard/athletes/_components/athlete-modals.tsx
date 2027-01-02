"use client";

import { useState } from "react";
import {
  checkoutAthleteBatchAction,
  createAthleteAction,
  createCompetitionEntryAction,
  requestPaidRevisionAction,
  updateAthleteAction,
  updateAthleteDocumentsAction,
} from "@/actions/contingent-actions";
import {
  BELT_RANKS,
  calculateEntryFee,
  checkClassEligibility,
  formatRupiah,
  type AthleteSummaryDTO,
  type CompetitionClassDTO,
} from "@/lib/taekwondo";
import { FileDrop } from "../../_components/file-drop";
import { ReviewTag } from "../../_components/tag";
import { Field, TeamModal } from "../../_components/team-modal";
import { useForm } from "../../_components/use-form";
import { ClassPicker } from "./class-picker";

export type TeamAthlete = AthleteSummaryDTO & {
  birthPlace: string;
  birthDate: string;
  heightCm: number;
  photoKey: string | null;
  identityDocKey: string | null;
  beltCertKey: string | null;
  docAdminNote: string | null;
};

export type TeamEntry = {
  id: string;
  classId: string;
  classLabel: string;
  teamName: string | null;
  fee: number;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID_LOCKED" | "DISQUALIFIED";
  athleteIds: string[];
  revising: boolean;
};

type Close = { onClose: () => void; onDone: (message: string) => void };

const IMAGE = "image/jpeg,image/png,image/webp";
const DOCUMENT = `${IMAGE},application/pdf`;

function AthleteFiles({ athlete }: { athlete?: TeamAthlete }) {
  return (
    <div className="team-files">
      <FileDrop
        name="photoFile"
        label="Pas Foto"
        accept={IMAGE}
        hint="JPG, PNG, atau WEBP · maks. 5 MB"
        current={athlete?.photoKey}
      />
      <FileDrop
        name="identityFile"
        label="Akta Lahir / KK / KTP"
        accept={DOCUMENT}
        hint="JPG, PNG, atau PDF · maks. 5 MB"
        current={athlete?.identityDocKey}
      />
      <FileDrop
        name="beltCertFile"
        label="Sertifikat Sabuk"
        accept={DOCUMENT}
        hint="JPG, PNG, atau PDF · maks. 5 MB"
        current={athlete?.beltCertKey}
      />
    </div>
  );
}

function Biodata({
  athlete,
  onProfile,
}: {
  athlete?: TeamAthlete;
  onProfile?: (profile: { gender?: "M" | "F"; weightKg?: number }) => void;
}) {
  return (
    <>
      <Field label="Nama Lengkap Atlet" required>
        <input
          name="fullName"
          required
          maxLength={120}
          defaultValue={athlete?.fullName}
          placeholder="Sesuai akta lahir"
        />
      </Field>
      <div className="team-pair">
        <Field label="Tanggal Lahir" required>
          <input
            name="birthDate"
            type="date"
            required
            defaultValue={athlete?.birthDate}
          />
        </Field>
        <Field label="Gender" required>
          <select
            name="gender"
            defaultValue={athlete?.gender ?? "M"}
            onChange={(event) =>
              onProfile?.({ gender: event.target.value as "M" | "F" })
            }
          >
            <option value="M">Putra (M)</option>
            <option value="F">Putri (F)</option>
          </select>
        </Field>
        <Field label="Tempat Lahir" required>
          <input
            name="birthPlace"
            required
            defaultValue={athlete?.birthPlace}
            placeholder="Kota / kabupaten"
          />
        </Field>
        <Field label="Tingkat Sabuk" required>
          <select name="beltRank" defaultValue={athlete?.beltRank}>
            {BELT_RANKS.map((rank) => (
              <option key={rank}>{rank}</option>
            ))}
          </select>
        </Field>
        <Field label="Berat Badan (kg)" required>
          <input
            name="weightKg"
            type="number"
            step="0.1"
            min="10"
            max="200"
            required
            defaultValue={athlete?.weightKg}
            onChange={(event) =>
              onProfile?.({ weightKg: Number(event.target.value) })
            }
          />
        </Field>
        <Field label="Tinggi Badan (cm)" required>
          <input
            name="heightCm"
            type="number"
            step="0.5"
            min="80"
            max="230"
            required
            defaultValue={athlete?.heightCm}
          />
        </Field>
      </div>
    </>
  );
}

export function AddAthleteModal({
  classes,
  classId = "",
  onClose,
  onDone,
}: Close & { classes: CompetitionClassDTO[]; classId?: string }) {
  const form = useForm(createAthleteAction, onDone);
  const single = classes.filter((cls) => cls.minAthletes === 1);
  const initial = single.find((cls) => cls.id === classId);
  const [chosen, setChosen] = useState(initial?.id ?? "");
  const [profile, setProfile] = useState<{
    gender: "M" | "F";
    weightKg: number;
  }>({ gender: "M", weightKg: 0 });
  const candidate = {
    ...profile,
    id: "",
    fullName: "",
    beltRank: "",
    docStatus: "INCOMPLETE" as const,
  };
  return (
    <TeamModal
      title="Tambah Atlet Baru"
      submit={chosen ? "Simpan sebagai Draft" : "Simpan Atlet"}
      form={form}
      onClose={onClose}
    >
      <Biodata
        onProfile={(change) => setProfile((old) => ({ ...old, ...change }))}
      />
      <ClassPicker
        name="competitionClassId"
        label="Smart Search Kelas"
        classes={single}
        athletes={[candidate]}
        value={chosen}
        onChange={setChosen}
        hint="Boleh dipilih nanti. Kelas pair dan beregu didaftarkan setelah semua atletnya ditambahkan."
      />
      <AthleteFiles />
    </TeamModal>
  );
}

export function EditAthleteModal({
  athlete,
  onClose,
  onDone,
}: Close & { athlete: TeamAthlete }) {
  const form = useForm(updateAthleteAction, onDone);
  return (
    <TeamModal
      title="Edit / Lengkapi Data Atlet"
      submit="Simpan Perubahan"
      form={form}
      onClose={onClose}
    >
      <input type="hidden" name="athleteId" value={athlete.id} />
      <Biodata athlete={athlete} />
      <AthleteFiles athlete={athlete} />
    </TeamModal>
  );
}

export function AthleteFilesModal({
  athlete,
  onClose,
  onDone,
}: Close & { athlete: TeamAthlete }) {
  const form = useForm(updateAthleteDocumentsAction, onDone);
  const verified = athlete.docStatus === "VERIFIED";
  return (
    <TeamModal
      title={`Berkas Atlet · ${athlete.fullName}`}
      submit="Simpan Berkas"
      form={verified ? undefined : form}
      onClose={onClose}
    >
      <input type="hidden" name="athleteId" value={athlete.id} />
      {athlete.docStatus !== "INCOMPLETE" && (
        <div>
          <ReviewTag status={athlete.docStatus} />
        </div>
      )}
      {athlete.docAdminNote && (
        <p className="alert-error">Catatan panitia: {athlete.docAdminNote}</p>
      )}
      {verified ? (
        <ul className="file-links">
          {[
            ["Pas Foto", athlete.photoKey],
            ["Akta Lahir / KK / KTP", athlete.identityDocKey],
            ["Sertifikat Sabuk", athlete.beltCertKey],
          ].map(
            ([label, key]) =>
              key && (
                <li key={label}>
                  <span>{label}</span>
                  <a
                    href={`/api/files/${key}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Lihat berkas
                  </a>
                </li>
              ),
          )}
        </ul>
      ) : (
        <AthleteFiles athlete={athlete} />
      )}
    </TeamModal>
  );
}

/** Daftarkan atlet yang sudah ada ke sebuah kelas, termasuk pair dan beregu. */
export function EnrollModal({
  athletes,
  classes,
  classId = "",
  athleteId,
  onClose,
  onDone,
  onAdd,
}: Close & {
  athletes: TeamAthlete[];
  classes: CompetitionClassDTO[];
  classId?: string;
  athleteId?: string;
  onAdd: (classId: string) => void;
}) {
  const form = useForm(createCompetitionEntryAction, onDone);
  const [chosen, setChosen] = useState(classId);
  const [members, setMembers] = useState<string[]>(
    athleteId ? [athleteId] : [],
  );
  const cls = classes.find((item) => item.id === chosen);
  const eligible = cls
    ? athletes.filter((ath) => checkClassEligibility(cls, [ath]).eligible)
    : athletes;
  const team = athletes.filter((ath) => members.includes(ath.id));
  const need = cls
    ? cls.minAthletes === cls.maxAthletes
      ? `${cls.minAthletes} atlet`
      : `${cls.minAthletes}–${cls.maxAthletes} atlet`
    : "";
  return (
    <TeamModal
      title="Daftarkan ke Kelas"
      submit="Simpan sebagai Draft"
      form={form}
      onClose={onClose}
    >
      <ClassPicker
        name="competitionClassId"
        label="Smart Search Kelas"
        classes={classes}
        athletes={team}
        value={chosen}
        onChange={setChosen}
        required
      />
      <fieldset className="team-field">
        <legend>
          Atlet<b aria-hidden="true"> *</b>
          {cls && <small> · butuh {need}</small>}
        </legend>
        <div className="member-list">
          {eligible.map((ath) => (
            <label key={ath.id}>
              <input
                type={cls?.maxAthletes === 1 ? "radio" : "checkbox"}
                name="athleteIds"
                value={ath.id}
                checked={members.includes(ath.id)}
                onChange={(event) =>
                  setMembers(
                    cls?.maxAthletes === 1
                      ? [ath.id]
                      : event.target.checked
                        ? [...members, ath.id]
                        : members.filter((id) => id !== ath.id),
                  )
                }
              />
              <span>
                {ath.fullName}
                <small>
                  {ath.gender === "M" ? "Putra" : "Putri"} · {ath.weightKg} kg ·{" "}
                  {ath.beltRank}
                </small>
              </span>
            </label>
          ))}
          {!eligible.length && <p>Belum ada atlet yang sesuai kelas ini.</p>}
        </div>
      </fieldset>
      {(!cls || cls.maxAthletes === 1) && !athleteId && (
        <button
          type="button"
          className="btn-secondary"
          onClick={() => onAdd(chosen)}
        >
          + Tambah Atlet Baru
        </button>
      )}
      {cls && cls.maxAthletes > 1 && (
        <Field label="Nama Tim / Regu" hint="Opsional, misalnya Pair A">
          <input name="teamName" maxLength={80} />
        </Field>
      )}
      {cls && (
        <p className="team-total">
          <span>Biaya Pendaftaran</span>
          <b>{formatRupiah(calculateEntryFee(cls, team.length))}</b>
        </p>
      )}
    </TeamModal>
  );
}

export function CheckoutModal({
  entries,
  names,
  onClose,
  onDone,
}: Close & { entries: TeamEntry[]; names: (entry: TeamEntry) => string }) {
  const form = useForm(checkoutAthleteBatchAction, onDone);
  return (
    <TeamModal
      title="Checkout Batch Nomor Pertandingan"
      submit="Buat Invoice Batch"
      form={form}
      onClose={onClose}
    >
      <p className="muted">
        {entries.length} nomor pertandingan berstatus DRAFT siap di-checkout:
      </p>
      <ul className="checkout-list">
        {entries.map((entry) => (
          <li key={entry.id}>
            <input type="hidden" name="entryIds" value={entry.id} />
            <span>
              {names(entry)} · {entry.classLabel}
            </span>
            <b>{formatRupiah(entry.fee)}</b>
          </li>
        ))}
      </ul>
      <p className="team-total">
        <span>Total Tagihan Batch (INV-ATL)</span>
        <b>
          {formatRupiah(entries.reduce((sum, entry) => sum + entry.fee, 0))}
        </b>
      </p>
    </TeamModal>
  );
}

export function RevisionModal({
  entry,
  athletes,
  classes,
  fee,
  onClose,
  onDone,
}: Close & {
  entry: TeamEntry;
  athletes: TeamAthlete[];
  classes: CompetitionClassDTO[];
  fee: number;
}) {
  const form = useForm(requestPaidRevisionAction, onDone);
  const [target, setTarget] = useState("");
  const members = athletes.filter((ath) => entry.athleteIds.includes(ath.id));
  return (
    <TeamModal
      title="Ajukan Tiket Pindah Kelas (Paywall Revisi)"
      submit="Ajukan & Buat Tagihan"
      form={form}
      onClose={onClose}
    >
      <input type="hidden" name="entryId" value={entry.id} />
      <div className="paywall">
        <strong>Nomor Berstatus PAID_LOCKED</strong>
        <p>
          Perubahan kelas memerlukan tiket revisi (INV-REV) sebesar{" "}
          {formatRupiah(fee)} dan berlaku otomatis setelah disetujui panitia.
        </p>
      </div>
      <Field label="Atlet">
        <input readOnly value={members.map((a) => a.fullName).join(", ")} />
      </Field>
      <Field label="Kelas Saat Ini (Terkunci)">
        <input readOnly value={entry.classLabel} />
      </Field>
      <ClassPicker
        name="targetClassId"
        label="Kelas Tujuan Baru"
        classes={classes.filter(
          (cls) =>
            cls.id !== entry.classId &&
            members.length >= cls.minAthletes &&
            members.length <= cls.maxAthletes,
        )}
        athletes={members}
        value={target}
        onChange={setTarget}
        required
      />
      <Field label="Alasan Pindah Kelas" required>
        <input
          name="reason"
          required
          maxLength={300}
          placeholder="Contoh: berat badan naik ke kelas berikutnya"
        />
      </Field>
      <Field label="Biaya Administrasi Revisi">
        <input readOnly value={formatRupiah(fee)} />
      </Field>
    </TeamModal>
  );
}
