import { Users, Contact, Wallet, Swords } from "lucide-react";
import { PageHeader, Badge } from "@/components/ui";
import { Metrics } from "@/components/ui/metrics";
import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Lock } from "lucide-react";
import {
  InvoiceUploadCard,
  type InvoiceViewDTO,
} from "./_components/invoice-upload-card";
import {
  athletes,
  competitionEntries,
  contingents,
  db,
  events,
  invoices,
} from "@/db";
import { requireSession } from "@/lib/auth";

export default async function ContingentOverviewPage() {
  const session = await requireSession();
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  const [
    [event],
    [contingentInvoice],
    athleteList,
    entryList,
    staffRows,
  ] = await Promise.all([
    db.select().from(events).where(eq(events.id, contingent.eventId)),
    db
      .select()
      .from(invoices)
      .where(
        and(
          eq(invoices.contingentId, contingent.id),
          eq(invoices.type, "CONTINGENT_REGISTRATION"),
        ),
      )
      .orderBy(desc(invoices.createdAt))
      .limit(1),
    db
      .select()
      .from(athletes)
      .where(eq(athletes.contingentId, contingent.id)),
    db
      .select()
      .from(competitionEntries)
      .where(eq(competitionEntries.contingentId, contingent.id)),
    db.execute<{ total: number }>(
      sql`select count(*)::int total from tournament.officials where team=${contingent.id}`,
    ),
  ]);
  const [staff] = staffRows.rows;
  const verifiedAthletes = athleteList.filter(
    (a) => a.docStatus === "VERIFIED",
  ).length;
  const paidEntries = entryList.filter(
    (e) => e.status === "PAID_LOCKED",
  ).length;
  const draftEntries = entryList.filter((e) => e.status === "DRAFT").length;

  const invoiceDto: InvoiceViewDTO | null = contingentInvoice
    ? {
        id: contingentInvoice.id,
        invoiceNumber: contingentInvoice.invoiceNumber,
        type: contingentInvoice.type,
        totalAmount: contingentInvoice.totalAmount,
        paymentProofKey: contingentInvoice.paymentProofKey,
        senderAccountInfo: contingentInvoice.senderAccountInfo,
        status: contingentInvoice.status,
        adminNote: contingentInvoice.adminNote,
        createdAtLabel: contingentInvoice.createdAt.toLocaleDateString("id-ID"),
      }
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          contingent.status === "UNLOCKED"
            ? "Statistik & Data Tim"
            : "Pembayaran & Verifikasi Kontingen"
        }
        description={`${contingent.name} · ${event.name} · ${event.eventDateLabel}`}
        actions={
          <Badge
            variant={contingent.status === "UNLOCKED" ? "success" : "warning"}
          >
            {contingent.status}
          </Badge>
        }
      />
      {/* Lock Screen when NOT UNLOCKED */}
      {contingent.status !== "UNLOCKED" ? (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
            <div className="w-9 h-9 rounded-md bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-amber-950">
                {contingent.status === "LOCKED"
                  ? "Menu Input Atlet Masih Terkunci"
                  : "Bukti Pembayaran Sedang Diverifikasi"}
              </h2>
              <p className="text-xs text-amber-900 mt-1">
                Unggah bukti transfer registrasi kontingen di bawah ini untuk
                membuka menu Atlet dan Kelas.
              </p>
            </div>
          </div>

          {invoiceDto && (
            <InvoiceUploadCard
              invoice={invoiceDto}
              bankInfo={{
                bankName: event.bankName,
                bankAccountNumber: event.bankAccountNumber,
                bankAccountHolder: event.bankAccountHolder,
              }}
            />
          )}
        </div>
      ) : (
        <>
          <Metrics
            items={[
              [
                "Total Atlet Tim",
                athleteList.length,
                `${verifiedAthletes} berkas terverifikasi`,
                "/dashboard/athletes",
                Users,
              ],
              [
                "Coach & Official",
                staff.total,
                "Kelola ofisial tim",
                "/dashboard/officials",
                Contact,
              ],
              [
                "Nomor Lunas",
                paidEntries,
                `${draftEntries} nomor masih draf`,
                "/dashboard/entries",
                Wallet,
              ],
              [
                "Nomor Pertandingan",
                entryList.length,
                "Lihat jadwal tim",
                "/dashboard/schedule",
                Swords,
              ],
            ]}
          />
          <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
            <section className="panel space-y-4">
              <h2>Kelengkapan Berkas Kontingen</h2>
              {[
                [
                  "Berkas Atlet",
                  `${verifiedAthletes} dari ${athleteList.length} berkas terverifikasi`,
                  "/dashboard/athletes",
                ],
                [
                  "Kelas Pertandingan",
                  `${draftEntries} nomor menunggu checkout`,
                  "/dashboard/entries",
                ],
                [
                  "Tagihan & Pembayaran",
                  event.activeBatchName,
                  "/dashboard/invoices",
                ],
              ].map(([title, detail, path]) => (
                <div
                  key={path}
                  className="subpanel flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <strong>{title}</strong>
                    <p className="muted text-xs tabular-nums">{detail}</p>
                  </div>
                  <Link href={path} className="btn-secondary">
                    Kelola
                  </Link>
                </div>
              ))}
            </section>
            <section className="panel">
              <h2>Profil Kontingen</h2>
              <dl>
                {[
                  ["Nama Tim", contingent.name],
                  ["Kota / Kab.", contingent.city],
                  ["Manajer", contingent.managerName],
                  ["WhatsApp", contingent.managerWhatsapp],
                  ["Status Akun", contingent.status],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex flex-wrap justify-between gap-2 border-b py-3 text-xs"
                  >
                    <dt className="muted">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
