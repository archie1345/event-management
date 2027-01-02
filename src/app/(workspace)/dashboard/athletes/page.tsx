import LiveWorkspace from "../../admin/live/_components/workspace";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { Badge, Card, DataTable, EmptyState, PageHeader } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import {
  CreateAthleteForm,
  UpdateAthleteDocsInline,
} from "./_components/athlete-form";
import { athletes, contingents, db } from "@/db";
import { requireSession } from "@/lib/auth";

export default async function ContingentAthletesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const session = await requireSession();
  if (session.role !== "KONTINGEN" || !session.contingentId) redirect("/dashboard");
  const { tab } = await searchParams;
  if (tab === "transfer") return <LiveWorkspace searchParams={searchParams} transferOnly />;
  const { q = "" } = await searchParams;
  const [contingent] = await db
    .select()
    .from(contingents)
    .where(eq(contingents.id, session.contingentId!));

  if (!contingent || contingent.status !== "UNLOCKED") {
    redirect("/dashboard");
  }

  const athleteList = await db
    .select()
    .from(athletes)
    .where(eq(athletes.contingentId, contingent.id))
    .orderBy(desc(athletes.createdAt));

  const needle = q.trim().toLowerCase();
  const filtered = needle
    ? athleteList.filter((a) =>
        [a.fullName, a.birthPlace, a.beltRank, a.docStatus]
          .join(" ")
          .toLowerCase()
          .includes(needle),
      )
    : athleteList;

  return (
    <div className="space-y-5">
      <Link className="btn-secondary" href="/dashboard/athletes?tab=transfer">Mutasi Atlet</Link>
      <PageHeader
        title="Data & Berkas Atlet"
        description={`Daftarkan atlet dan kelola dokumen persyaratan (${athleteList.length} atlet terdaftar).`}
        actions={
          <>
            <Link className="btn-secondary" href="/dashboard/entries">
              Kelas & Checkout
            </Link>
            <Dialog
              label="+ Tambah Atlet"
              title="Tambah Atlet Baru"
              closeOnSubmit={false}
            >
              <CreateAthleteForm />
            </Dialog>
          </>
        }
      />

      <Card>
        <form className="tools mb-4">
          <label>
            <input
              type="search"
              name="q"
              defaultValue={q}
              aria-label="Cari atlet"
              placeholder="Cari nama atlet, kota lahir, atau sabuk…"
            />
          </label>
          <button type="submit" className="primary">
            Cari
          </button>
          {q && (
            <Link className="btn-secondary" href="/dashboard/athletes">
              Reset
            </Link>
          )}
        </form>

        {filtered.length === 0 ? (
          <EmptyState
            message={
              q
                ? "Tidak ada atlet yang sesuai dengan pencarian."
                : "Belum ada atlet terdaftar. Klik + Tambah Atlet untuk memulai."
            }
          />
        ) : (
          <DataTable
            headers={[
              "Nama Atlet",
              "Gender",
              "TTL",
              "Fisik & Sabuk",
              "Berkas Dokumen",
              "Status",
              "Aksi",
            ]}
          >
            {filtered.map((ath) => (
              <tr key={ath.id}>
                <td>
                  <strong>{ath.fullName}</strong>
                  {ath.docAdminNote && (
                    <p className="text-xs text-red-700 mt-0.5">
                      Catatan: {ath.docAdminNote}
                    </p>
                  )}
                </td>
                <td>{ath.gender === "M" ? "Putra (M)" : "Putri (F)"}</td>
                <td className="text-xs tabular-nums">
                  {ath.birthPlace}, {ath.birthDate}
                </td>
                <td className="text-xs tabular-nums">
                  <strong>{ath.weightKg} kg</strong> · {ath.heightCm} cm
                  <div className="muted">{ath.beltRank}</div>
                </td>
                <td>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {ath.photoKey ? (
                      <a
                        href={`/api/files/${ath.photoKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 accent"
                      >
                        Foto <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="muted">Foto —</span>
                    )}
                    {ath.identityDocKey ? (
                      <a
                        href={`/api/files/${ath.identityDocKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 accent"
                      >
                        Akta/KK <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="muted">Akta/KK —</span>
                    )}
                    {ath.beltCertKey ? (
                      <a
                        href={`/api/files/${ath.beltCertKey}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 accent"
                      >
                        Sabuk <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="muted">Sabuk —</span>
                    )}
                  </div>
                </td>
                <td>
                  <Badge
                    variant={
                      ath.docStatus === "VERIFIED"
                        ? "success"
                        : ath.docStatus === "PENDING"
                          ? "warning"
                          : ath.docStatus === "REJECTED"
                            ? "danger"
                            : "neutral"
                    }
                  >
                    {ath.docStatus === "VERIFIED"
                      ? "Berkas Valid"
                      : ath.docStatus === "PENDING"
                        ? "Menunggu Cek"
                        : ath.docStatus === "REJECTED"
                          ? "Ditolak"
                          : "Belum Lengkap"}
                  </Badge>
                </td>
                <td>
                  {ath.docStatus !== "VERIFIED" ? (
                    <UpdateAthleteDocsInline athleteId={ath.id} />
                  ) : (
                    <span className="text-xs muted">Terverifikasi</span>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Card>
    </div>
  );
}
