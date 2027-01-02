import { desc, eq } from "drizzle-orm";
import { EmptyState, PageHeader } from "@/components/ui";
import {
  InvoiceUploadCard,
  type InvoiceViewDTO,
} from "../_components/invoice-upload-card";
import { contingents, db, events, invoices } from "@/db";
import { requireSession } from "@/lib/auth";

export default async function ContingentInvoicesPage() {
  const session = await requireSession();
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  const [[event], invoiceList] = await Promise.all([
    db.select().from(events).where(eq(events.id, contingent.eventId)),
    db
      .select()
      .from(invoices)
      .where(eq(invoices.contingentId, contingent.id))
      .orderBy(desc(invoices.createdAt)),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pembayaran & Tagihan"
        description="Unggah bukti transfer untuk pendaftaran kontingen, batch nomor pertandingan, atau tiket revisi."
      />

      {invoiceList.length === 0 ? (
        <EmptyState message="Belum ada tagihan pada kontingen ini." />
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
