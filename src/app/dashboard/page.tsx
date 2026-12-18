import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { ArrowRight, Lock, ShieldCheck, Trophy, Users } from "lucide-react";
import {
  InvoiceUploadCard,
  type InvoiceViewDTO,
} from "@/components/invoice-upload-card";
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

  const [event] = await db
    .select()
    .from(events)
    .where(eq(events.id, contingent.eventId));

  const [contingentInvoice] = await db
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.contingentId, contingent.id),
        eq(invoices.type, "CONTINGENT_REGISTRATION")
      )
    )
    .orderBy(desc(invoices.createdAt))
    .limit(1);

  const athleteList = await db
    .select()
    .from(athletes)
    .where(eq(athletes.contingentId, contingent.id));

  const entryList = await db
    .select()
    .from(competitionEntries)
    .where(eq(competitionEntries.contingentId, contingent.id));

  const verifiedAthletes = athleteList.filter(
    (a) => a.docStatus === "VERIFIED"
  ).length;
  const paidEntries = entryList.filter(
    (e) => e.status === "PAID_LOCKED"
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
      {/* Event Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-red-950 text-white p-6 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
              {event.activeBatchName}
            </span>
            <h1 className="text-2xl font-extrabold mt-2">{event.name}</h1>
            <p className="text-xs text-slate-300 mt-1">
              {event.location} • Pelaksanaan: {event.eventDateLabel}
            </p>
          </div>
          <div className="text-right text-xs text-slate-300">
            <div>Manajer: {contingent.managerName}</div>
            <div>WA: {contingent.managerWhatsapp}</div>
          </div>
        </div>
      </div>

      {/* Lock Screen when NOT UNLOCKED */}
      {contingent.status !== "UNLOCKED" ? (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-amber-950">
                {contingent.status === "LOCKED"
                  ? "Menu Input Atlet Masih Terkunci"
                  : "Bukti Pembayaran Kontingen Sedang Diverifikasi Panitia"}
              </h2>
              <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                Sesuai prosedur kejuaraan, silakan selesaikan dan unggah bukti
                pembayaran pendaftaran kontingen di bawah ini. Setelah panitia
                memvalidasi pembayaran Anda, menu{" "}
                <strong>Data Atlet & Berkas</strong> serta{" "}
                <strong>Daftar Kelas</strong> akan terbuka otomatis.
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
          {/* Unlocked Summary Metrics */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Total Atlet
                </span>
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900">
                {athleteList.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {verifiedAthletes} berkas atlet terverifikasi
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Nomor Pertandingan
                </span>
                <Trophy className="w-4 h-4 text-red-600" />
              </div>
              <div className="text-3xl font-extrabold text-slate-900">
                {entryList.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {paidEntries} lunas terkunci • {draftEntries} draft
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Status Kontingen
                </span>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-lg font-extrabold text-emerald-700">
                Aktif / Terbuka
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Bebas tambah atlet & checkout bertahap
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Link
              href="/dashboard/athletes"
              className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-red-500 transition flex items-center justify-between"
            >
              <div>
                <h3 className="font-bold text-slate-900">
                  1. Kelola Data Atlet & Upload Berkas
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Tambahkan atlet, Pas Foto, Akta/KK, dan Sertifikat Sabuk.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-red-600 transition" />
            </Link>

            <Link
              href="/dashboard/entries"
              className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-red-500 transition flex items-center justify-between"
            >
              <div>
                <h3 className="font-bold text-slate-900">
                  2. Pilih Kelas Pertandingan & Checkout
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Cari cepat Kyorugi, Poomsae Recognized, & Freestyle.
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-red-600 transition" />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
