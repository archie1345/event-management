import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Lock } from "lucide-react";
import {
  InvoiceUploadCard,
  type InvoiceViewDTO,
} from "./_components/invoice-upload-card";
import { FileTag, ReviewTag, Tag } from "./_components/tag";
import { TeamHeader } from "./_components/team-header";
import { UploadDocument } from "./_components/upload-document";
import {
  contingentProfiles,
  contingents,
  db,
  events,
  invoices,
} from "@/db";
import { requireSession } from "@/lib/auth";
import { normalDuty, OFFICIAL_DUTIES } from "@/lib/officials";

export default async function ContingentOverviewPage() {
  const session = await requireSession();
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  const [
    [event],
    [contingentInvoice],
    { rows: [totals] },
    { rows: staff },
    [profile],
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
    db.execute<Record<string, number>>(sql`
      with mine as (
        select e.id,e.status,c.discipline from competition_entries e
        join competition_classes c on c.id=e.competition_class_id
        where e.contingent_id=${contingent.id}
      ), places as (
        select unnest(array['gold','silver','bronze','bronze']) medal,
          unnest(array[gold_entry_id,silver_entry_id,bronze1_entry_id,bronze2_entry_id]) entry,
          unnest(array[gold_team_name,silver_team_name,bronze1_team_name,bronze2_team_name]) team
        from class_winners where event_id=${contingent.eventId} and published
      ), medals as (
        select medal from places where entry in (select id from mine) or (entry is null and team=${contingent.name})
      )
      select
        (select count(*)::int from athletes where contingent_id=${contingent.id}) athletes,
        (select count(distinct l.athlete_id)::int from mine m join competition_entry_athletes l on l.entry_id=m.id where m.discipline='KYORUGI') kyorugi,
        (select count(distinct l.athlete_id)::int from mine m join competition_entry_athletes l on l.entry_id=m.id where m.discipline<>'KYORUGI') poomsae,
        (select count(*)::int from mine where status='PAID_LOCKED') paid,
        (select count(*)::int from mine where status='DRAFT') draft,
        (select count(*)::int from medals where medal='gold') gold,
        (select count(*)::int from medals where medal='silver') silver,
        (select count(*)::int from medals where medal='bronze') bronze`),
    db.execute<{ duty: string }>(
      sql`select duty from tournament.officials where team=${contingent.id}`,
    ),
    db
      .select({ logoKey: contingentProfiles.logoKey })
      .from(contingentProfiles)
      .where(eq(contingentProfiles.ownerUserId, session.userId)),
  ]);
  const unlocked = contingent.status === "UNLOCKED";
  const duties = OFFICIAL_DUTIES.flatMap((duty) => {
    const count = staff.filter((s) => normalDuty(s.duty) === duty).length;
    return count ? [`${count} ${duty}`] : [];
  });
  const medals = (
    [
      [totals.gold, "Emas"],
      [totals.silver, "Perak"],
      [totals.bronze, "Perunggu"],
    ] as const
  ).filter(([count]) => count);
  const metrics = [
    [
      "Total Atlet Tim",
      totals.athletes,
      `${totals.kyorugi} Kyorugi · ${totals.poomsae} Poomsae`,
      "/dashboard/athletes",
      "#20324a",
    ],
    [
      "Coach & Official",
      staff.length,
      duties.join(" · ") || "Belum ada data",
      "/dashboard/officials",
      "#1d4ed8",
    ],
    [
      "Nomor Lunas (PAID_LOCKED)",
      totals.paid,
      `${totals.draft} nomor masih Draft`,
      "/dashboard/entries",
      "#16a34a",
    ],
    [
      "Perolehan Medali",
      totals.gold + totals.silver + totals.bronze,
      medals.length
        ? `${medals.map(([count, name]) => `${count} ${name}`).join(" · ")} (Live)`
        : "Belum ada medali",
      "/dashboard/schedule",
      "#d97706",
    ],
  ] as const;
  const documents = [
    {
      kind: "statement",
      title: "Surat Pernyataan Kontingen",
      hint: "Ditandatangani manajer di atas materai · PDF maksimal 2 MB",
      fileKey: contingent.statementLetterKey,
      status: contingent.statementDocStatus,
      accept: "application/pdf",
    },
    {
      kind: "recommendation",
      title: "Surat Rekomendasi Pengcab / Dojang",
      hint: "Format PDF maksimal 2 MB",
      fileKey: contingent.recommendationLetterKey,
      status: contingent.recommendationDocStatus,
      accept: "application/pdf",
    },
    {
      kind: "logo",
      title: "Logo Kontingen (PNG Transparan)",
      hint: "Untuk tampilan bagan & layar arena · maksimal 2 MB",
      fileKey: contingent.logoKey ?? profile?.logoKey,
      status: null,
      accept: "image/png",
    },
  ] as const;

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
    <div className="team-page">
      <TeamHeader
        title={
          unlocked ? "Statistik & Data Tim" : "Pembayaran & Verifikasi Kontingen"
        }
        description={`Ringkasan keikutsertaan ${contingent.name} di ${event.name} dan kelengkapan berkas kontingen.`}
      >
        <Tag
          tone={
            unlocked ? "ok" : contingent.status === "LOCKED" ? "bad" : "wait"
          }
        >
          {unlocked
            ? "Diverifikasi"
            : contingent.status === "LOCKED"
              ? "Belum Lunas"
              : "Perlu Verifikasi"}
        </Tag>
      </TeamHeader>
      {/* Lock Screen when NOT UNLOCKED */}
      {!unlocked ? (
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
          <div className="team-metrics">
            {metrics.map(([label, count, detail, href, dot]) => (
              <Link key={label} href={href} className="team-metric">
                <span>
                  {label}
                  <i aria-hidden="true" style={{ background: dot }} />
                </span>
                <b>{count}</b>
                <small>{detail}</small>
              </Link>
            ))}
          </div>
          <div className="team-overview">
            <section className="team-card">
              <h2>Kelengkapan Berkas Kontingen</h2>
              {documents.map((doc) => (
                <div key={doc.kind} className="doc-row">
                  <div>
                    <strong>{doc.title}</strong>
                    <p>{doc.hint}</p>
                  </div>
                  <div className="doc-actions">
                    <FileTag fileKey={doc.fileKey} />
                    {doc.status && <ReviewTag status={doc.status} />}
                    <UploadDocument
                      kind={doc.kind}
                      accept={doc.accept}
                      title={doc.title}
                    />
                  </div>
                </div>
              ))}
              {contingent.docAdminNote && (
                <p className="doc-message is-error">
                  Catatan panitia: {contingent.docAdminNote}
                </p>
              )}
            </section>
            <section className="team-card">
              <h2>Profil Kontingen</h2>
              <dl className="team-profile">
                {[
                  ["Nama Tim", contingent.name],
                  ["Kota / Kab.", contingent.city],
                  ["Manajer", contingent.managerName],
                  ["WhatsApp", contingent.managerWhatsapp],
                  ["Status Akun", "UNLOCKED (Aktif)"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              <Link href="/dashboard/profile" className="btn-secondary">
                Edit Profil Tim
              </Link>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
