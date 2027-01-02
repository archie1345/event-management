import { Dialog } from "@/components/ui/dialog";
import { RecordTable } from "@/components/ui/record-table";
import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Check, ExternalLink, X } from "lucide-react";
import { verifyInvoiceAction } from "@/actions/admin-actions";
import {
  competitionClasses,
  contingents,
  db,
  invoices,
  revisionRequests,
} from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { formatRupiah } from "@/lib/taekwondo";
import { allowed } from "@/lib/tournament";
import { listing, StatusBadge, type Params } from "../_lib/list";

export default async function AdminPaymentsPage(props: Params) {
  const staff = await requireStaffSession();
  const canVerify = allowed(staff.role, "verify");
  const { event, id, q, like, status, filters, pager, offset } =
    await listing(props);

  const rows = await db
    .select({
      inv: invoices,
      ctg: contingents,
      rev: revisionRequests,
      targetCls: competitionClasses,
    })
    .from(invoices)
    .innerJoin(contingents, eq(invoices.contingentId, contingents.id))
    .leftJoin(revisionRequests, eq(revisionRequests.invoiceId, invoices.id))
    .leftJoin(
      competitionClasses,
      eq(revisionRequests.targetClassId, competitionClasses.id),
    )
    .where(
      sql`contingents.event_id=${id} and concat_ws(' ',invoices.invoice_number,contingents.name) ilike ${like} and (${!status} or invoices.status::text=${status})`,
    )
    .limit(21)
    .offset(offset)
    .orderBy(desc(invoices.createdAt));

  const typeLabel: Record<string, string> = {
    CONTINGENT_REGISTRATION: "Registrasi Kontingen",
    ATHLETE_BATCH: "Batch Nomor Pertandingan",
    DATA_REVISION: "Tiket Revisi Kelas",
  };

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="overline">
            PENDAFTARAN · {event?.name ?? "PENYELENGGARA"}
          </p>
          <h1 className="mt-1">Verifikasi Pembayaran</h1>
          <p className="muted text-sm mt-1">
            Validasi bukti transfer kontingen, checkout batch nomor
            pertandingan, dan tiket pindah kelas berbayar.
          </p>
        </div>
        {event && (
          <Link
            className="btn-secondary"
            href={`/admin?view=teams&event=${id}`}
          >
            Daftar Kontingen
          </Link>
        )}
      </div>

      <section className="panel">
        {filters(
          ["WAITING_CONFIRMATION", "UNPAID", "APPROVED", "REJECTED"],
          "",
          "Cari nomor invoice atau kontingen…",
        )}

        {event?.locked && staff.role !== "ADMIN" && (
          <div className="alert-error mb-4" role="status">
            Event terkunci pada H+1. Perubahan status pembayaran dan tiket
            revisi hanya dapat dilakukan oleh Admin.
          </div>
        )}

        {rows.length === 0 ? (
          <div className="empty-state">
            {q || status
              ? "Tidak ada tagihan yang sesuai dengan filter aktif."
              : "Belum ada tagihan pendaftaran atau tiket revisi masuk pada event ini."}
          </div>
        ) : (
          <div className="table-wrap">
            <RecordTable>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Kontingen</th>
                  <th>Jenis & Rincian</th>
                  <th>Nominal</th>
                  <th>Bukti Transfer</th>
                  <th>Status</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 20).map(({ inv, ctg, rev, targetCls }) => {
                  const actionable =
                    canVerify &&
                    inv.status === "WAITING_CONFIRMATION" &&
                    (!event?.locked || staff.role === "ADMIN");
                  return (
                    <tr key={inv.id}>
                      <td>
                        <span className="font-mono font-semibold">
                          {inv.invoiceNumber}
                        </span>
                      </td>
                      <td>
                        <strong>{ctg.name}</strong>
                        <div className="muted text-xs">
                          {ctg.city}
                          {canVerify ? ` · ${ctg.managerName}` : ""}
                        </div>
                      </td>
                      <td className="cell-wrap">
                        <span className="font-medium">
                          {typeLabel[inv.type] ?? inv.type}
                        </span>
                        {inv.senderAccountInfo && canVerify && (
                          <div className="muted text-xs mt-0.5">
                            Pengirim: {inv.senderAccountInfo}
                          </div>
                        )}
                        {rev && targetCls && (
                          <div className="alert-warn mt-1.5 !p-2 !text-xs">
                            <strong>Pindah ke kelas:</strong>{" "}
                            {targetCls.searchLabel}
                            <div>Alasan: &ldquo;{rev.reason}&rdquo;</div>
                          </div>
                        )}
                        {inv.adminNote && (
                          <div className="muted text-xs mt-1">
                            Catatan: {inv.adminNote}
                          </div>
                        )}
                      </td>
                      <td>
                        <strong>{formatRupiah(inv.totalAmount)}</strong>
                      </td>
                      <td>
                        {inv.paymentProofKey && canVerify ? (
                          <a
                            href={`/api/files/${inv.paymentProofKey}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 accent text-sm"
                          >
                            Lihat Bukti <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <span className="muted text-xs">Belum diunggah</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge value={inv.status} />
                      </td>
                      <td>
                        {actionable ? (
                          <Dialog
                            title="Verifikasi Pembayaran"
                            label="Periksa Bukti"
                          >
                            <p className="mb-4">
                              {ctg.name} · {formatRupiah(inv.totalAmount)}
                            </p>
                            <iframe
                              title="Bukti transfer"
                              src={`/api/files/${inv.paymentProofKey}`}
                              className="mb-4 h-[40vh] w-full"
                              sandbox=""
                            />
                            <form
                              action={verifyInvoiceAction}
                              className="grid gap-2 min-w-[230px]"
                            >
                              <input
                                type="hidden"
                                name="invoiceId"
                                value={inv.id}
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
                                name="adminNote"
                                type="text"
                                placeholder="Catatan verifikasi / alasan tolak…"
                              />
                              <div className="row-actions">
                                <button
                                  type="submit"
                                  name="decision"
                                  value="APPROVE"
                                  className="primary"
                                >
                                  <Check aria-hidden="true" />
                                  Setujui
                                </button>
                                <button
                                  type="submit"
                                  name="decision"
                                  value="REJECT"
                                  className="btn-danger"
                                >
                                  <X aria-hidden="true" />
                                  Tolak
                                </button>
                              </div>
                            </form>
                          </Dialog>
                        ) : (
                          <span className="muted text-xs">
                            {inv.status === "APPROVED"
                              ? "Terverifikasi"
                              : inv.status === "UNPAID"
                                ? "Menunggu unggah bukti"
                                : "—"}
                          </span>
                        )}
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
