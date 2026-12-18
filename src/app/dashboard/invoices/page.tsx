import { desc, eq } from "drizzle-orm";
import {
  InvoiceUploadCard,
  type InvoiceViewDTO,
} from "@/components/invoice-upload-card";
import { contingents, db, events, invoices } from "@/db";
import { requireSession } from "@/lib/auth";

export default async function ContingentInvoicesPage() {
  const session = await requireSession();
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, contingent.eventId));

  const invoiceList = await db
    .select()
    .from(invoices)
    .where(eq(invoices.contingentId, contingent.id))
    .orderBy(desc(invoices.createdAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Tagihan & Riwayat Pembayaran
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Kelola pembayaran pendaftaran kontingen, batch nomor pertandingan
          atlet, maupun tiket revisi data.
        </p>
      </div>

      {invoiceList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Belum ada tagihan.
        </div>
      ) : (
        <div className="space-y-4">
          {invoiceList.map((inv) => {
            const dto: InvoiceViewDTO = {
              id: inv.id,
              invoiceNumber: inv.invoiceNumber,
              type: inv.type,
              totalAmount: inv.totalAmount,
              paymentProofKey: inv.paymentProofKey,
              senderAccountInfo: inv.senderAccountInfo,
              status: inv.status,
              adminNote: inv.adminNote,
              createdAtLabel: inv.createdAt.toLocaleDateString("id-ID"),
            };

            return (
              <InvoiceUploadCard
                key={inv.id}
                invoice={dto}
                bankInfo={{
                  bankName: event.bankName,
                  bankAccountNumber: event.bankAccountNumber,
                  bankAccountHolder: event.bankAccountHolder,
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
