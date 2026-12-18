import { listing, type Params } from "../list";
import { sql } from "drizzle-orm";
import { desc, eq } from "drizzle-orm";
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

export default async function AdminPaymentsPage(props: Params) {
  const staff = await requireStaffSession();
  const { event, id, like, status, filters, pager, offset } =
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Validasi Pembayaran & Tiket Revisi
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Menyetujui pembayaran Kontingen akan otomatis membuka kunci input
          atlet. Menyetujui Tiket Revisi akan otomatis memindahkan kelas atlet.
        </p>
      </div>

      {filters(["UNPAID", "WAITING_CONFIRMATION", "APPROVED", "REJECTED"])}
      {rows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Belum ada data tagihan masuk.
        </div>
      ) : (
        <div className="space-y-4">
          {rows.slice(0, 20).map(({ inv, ctg, rev, targetCls }) => (
            <div
              key={inv.id}
              className={`bg-white rounded-2xl border p-5 shadow-sm ${
                inv.status === "WAITING_CONFIRMATION"
                  ? "border-amber-300 ring-1 ring-amber-200"
                  : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-500">
                      {inv.invoiceNumber}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-slate-100 text-slate-800">
                      {inv.type === "CONTINGENT_REGISTRATION"
                        ? "TAHAP 1: UNLOCK KONTINGEN"
                        : inv.type === "ATHLETE_BATCH"
                          ? "TAHAP 2: BATCH ATLET"
                          : "PAYWALL: REVISI DATA"}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        inv.status === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700"
                          : inv.status === "WAITING_CONFIRMATION"
                            ? "bg-amber-100 text-amber-800"
                            : inv.status === "REJECTED"
                              ? "bg-red-50 text-red-700"
                              : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mt-1.5">
                    {ctg.name} ({ctg.city})
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Manajer: {ctg.managerName} • WA: {ctg.managerWhatsapp} •
                    Pengirim TF:{" "}
                    <strong className="text-slate-800">
                      {inv.senderAccountInfo ?? "Belum upload"}
                    </strong>
                  </div>

                  {rev && targetCls && (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      <strong>Permintaan Pindah Kelas ke:</strong>{" "}
                      {targetCls.searchLabel} — Alasan: &quot;{rev.reason}&quot;
                    </div>
                  )}
                </div>

                <div className="text-right">
                  <div className="text-xl font-extrabold text-slate-900">
                    {formatRupiah(inv.totalAmount)}
                  </div>
                  {inv.paymentProofKey ? (
                    <a
                      href={`/api/files/${inv.paymentProofKey}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 mt-1.5 text-xs font-bold text-blue-600 hover:underline"
                    >
                      Buka Bukti Transfer{" "}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="inline-block mt-1 text-xs text-slate-400">
                      Belum ada file bukti
                    </span>
                  )}
                </div>
              </div>

              {inv.status === "WAITING_CONFIRMATION" &&
                (!event?.locked || staff.role === "SUPER_ADMIN") && (
                  <form
                    action={verifyInvoiceAction}
                    className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3"
                  >
                    {event?.locked && (
                      <label>
                        Alasan perubahan SU
                        <input name="reason" required />
                      </label>
                    )}
                    <input type="hidden" name="invoiceId" value={inv.id} />
                    <input
                      aria-label="Catatan"
                      name="adminNote"
                      type="text"
                      placeholder="Catatan opsional (wajib bila ditolak)..."
                      className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      name="decision"
                      value="APPROVE"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Setujui & Validasi
                    </button>
                    <button
                      type="submit"
                      name="decision"
                      value="REJECT"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                    >
                      <X className="w-3.5 h-3.5" />
                      Tolak Bukti
                    </button>
                    <button type="reset">Batal</button>
                  </form>
                )}
            </div>
          ))}
        </div>
      )}
      {pager(rows.length)}
    </div>
  );
}
