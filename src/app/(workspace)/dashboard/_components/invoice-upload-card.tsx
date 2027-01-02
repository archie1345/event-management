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
import { Badge, Button, Card, FormField, InfoBanner, Input } from "@/components/ui";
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
    initialState,
  );

  const typeLabel =
    invoice.type === "CONTINGENT_REGISTRATION"
      ? "Pendaftaran Kontingen (Tahap 1)"
      : invoice.type === "ATHLETE_BATCH"
        ? "Batch Nomor Pertandingan Atlet"
        : "Biaya Administrasi Revisi Kelas";

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs font-mono font-semibold muted tabular-nums">
            {invoice.invoiceNumber} · {invoice.createdAtLabel}
          </span>
          <h2 className="mt-0.5">{typeLabel}</h2>
          <div className="text-2xl font-bold mt-1.5 tabular-nums">
            {formatRupiah(invoice.totalAmount)}
          </div>
        </div>

        <div>
          {invoice.status === "APPROVED" && (
            <Badge variant="success">
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Lunas Terverifikasi
            </Badge>
          )}
          {invoice.status === "WAITING_CONFIRMATION" && (
            <Badge variant="warning">
              <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
              Menunggu Validasi Panitia
            </Badge>
          )}
          {invoice.status === "UNPAID" && (
            <Badge variant="neutral">Belum Dibayar</Badge>
          )}
          {invoice.status === "REJECTED" && (
            <Badge variant="danger">
              <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              Ditolak Panitia
            </Badge>
          )}
        </div>
      </div>

      {invoice.status !== "APPROVED" && (
        <div className="subpanel text-xs">
          <div className="font-semibold">Rekening Tujuan Transfer</div>
          <div>
            {bankInfo.bankName} ·{" "}
            <span className="font-mono font-bold text-sm tabular-nums">
              {bankInfo.bankAccountNumber}
            </span>{" "}
            a.n. <span className="font-semibold">{bankInfo.bankAccountHolder}</span>
          </div>
        </div>
      )}

      {invoice.adminNote && (
        <InfoBanner tone="danger" title="Catatan Panitia">
          {invoice.adminNote}
        </InfoBanner>
      )}

      {invoice.paymentProofKey && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[var(--color-canvas)] px-3.5 py-2.5 rounded-lg border border-[var(--color-border)]">
          <span>
            Pengirim: <strong>{invoice.senderAccountInfo ?? "—"}</strong>
          </span>
          <a
            href={`/api/files/${invoice.paymentProofKey}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold accent"
          >
            Lihat Bukti Transfer <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {state.error && (
        <InfoBanner tone="danger" role="alert">
          {state.error}
        </InfoBanner>
      )}
      {state.success && (
        <InfoBanner tone="success" role="status">
          {state.success}
        </InfoBanner>
      )}

      {(invoice.status === "UNPAID" || invoice.status === "REJECTED") && (
        <form
          action={formAction}
          className="pt-4 border-t border-[var(--color-border)] grid sm:grid-cols-12 gap-3 items-end"
        >
          <input type="hidden" name="invoiceId" value={invoice.id} />
          <FormField
            label="Bank & Nama Pengirim"
            required
            className="sm:col-span-5"
          >
            <Input
              name="senderAccountInfo"
              type="text"
              required
              defaultValue={invoice.senderAccountInfo ?? ""}
              placeholder="BCA - Budi Santoso"
            />
          </FormField>

          <FormField
            label="Bukti Transfer"
            hint="JPG/PNG/PDF, maks 5MB"
            required
            className="sm:col-span-4"
          >
            <Input
              name="proofFile"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,application/pdf"
            />
          </FormField>

          <div className="sm:col-span-3">
            <Button type="submit" fullWidth disabled={pending}>
              <Upload className="w-4 h-4" strokeWidth={1.75} />
              {pending ? "Mengunggah…" : "Kirim Bukti"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
