"use client";

import { useActionState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Upload,
} from "lucide-react";
import type { ActionState } from "@/actions/auth-actions";
import { uploadInvoiceProofAction } from "@/actions/contingent-actions";
import { formatRupiah } from "@/lib/taekwondo";

export interface InvoiceViewDTO {
  id: string;
  invoiceNumber: string;
  type: "CONTINGENT_REGISTRATION" | "ATHLETE_BATCH" | "DATA_REVISION";
  totalAmount: number;
  paymentProofKey: string | null;
  senderAccountInfo: string | null;
  status: "UNPAID" | "WAITING_CONFIRMATION" | "APPROVED" | "REJECTED";
  adminNote: string | null;
  createdAtLabel: string;
}

const initialState: ActionState = {};

export function InvoiceUploadCard({
  invoice,
  bankInfo,
}: {
  invoice: InvoiceViewDTO;
  bankInfo: {
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
  };
}) {
  const [state, formAction, pending] = useActionState(
    uploadInvoiceProofAction,
    initialState
  );

  const typeLabel =
    invoice.type === "CONTINGENT_REGISTRATION"
      ? "Pendaftaran Kontingen (Tahap 1 - Buka Kunci)"
      : invoice.type === "ATHLETE_BATCH"
      ? "Biaya Pendaftaran Nomor Pertandingan Atlet"
      : "Biaya Administrasi Revisi / Pindah Kelas";

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-semibold text-slate-500">
            {invoice.invoiceNumber} • {invoice.createdAtLabel}
          </span>
          <h3 className="text-base font-bold text-slate-900 mt-0.5">
            {typeLabel}
          </h3>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {formatRupiah(invoice.totalAmount)}
          </div>
        </div>

        <div>
          {invoice.status === "APPROVED" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Lunas Terverifikasi
            </span>
          )}
          {invoice.status === "WAITING_CONFIRMATION" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-3.5 h-3.5" />
              Menunggu Validasi Panitia
            </span>
          )}
          {invoice.status === "UNPAID" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              Belum Dibayar
            </span>
          )}
          {invoice.status === "REJECTED" && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
              <AlertCircle className="w-3.5 h-3.5" />
              Ditolak Panitia
            </span>
          )}
        </div>
      </div>

      {invoice.status !== "APPROVED" && (
        <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
          <div className="font-semibold text-slate-900">
            Rekening Tujuan Transfer:
          </div>
          <div className="mt-1">
            {bankInfo.bankName} •{" "}
            <span className="font-mono font-bold text-sm text-slate-900">
              {bankInfo.bankAccountNumber}
            </span>{" "}
            a.n. <span className="font-semibold">{bankInfo.bankAccountHolder}</span>
          </div>
        </div>
      )}

      {invoice.adminNote && (
        <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          <span className="font-bold">Catatan Panitia:</span>{" "}
          {invoice.adminNote}
        </div>
      )}

      {invoice.paymentProofKey && (
        <div className="mt-3 flex items-center justify-between text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl border border-slate-200">
          <span>
            Pengirim:{" "}
            <strong className="text-slate-900">
              {invoice.senderAccountInfo ?? "-"}
            </strong>
          </span>
          <a
            href={`/api/files/${invoice.paymentProofKey}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700"
          >
            Lihat Bukti TF <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {state.error && (
        <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700">
          {state.success}
        </div>
      )}

      {(invoice.status === "UNPAID" || invoice.status === "REJECTED") && (
        <form
          action={formAction}
          className="mt-4 pt-4 border-t border-slate-100 grid sm:grid-cols-12 gap-3 items-end"
        >
          <input type="hidden" name="invoiceId" value={invoice.id} />
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bank & Nama Pengirim
            </label>
            <input
              name="senderAccountInfo"
              type="text"
              required
              defaultValue={invoice.senderAccountInfo ?? ""}
              placeholder="BCA - Budi Santoso"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bukti Transfer (JPG/PNG/PDF, maks 5MB)
            </label>
            <input
              name="proofFile"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={pending}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold transition"
            >
              <Upload className="w-3.5 h-3.5" />
              {pending ? "Mengunggah..." : "Kirim Bukti"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
