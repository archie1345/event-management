import { sql } from "drizzle-orm";
import { verifyTeamDocumentAction } from "@/actions/admin-actions";
import { Dialog } from "@/components/ui/dialog";
import { db } from "@/db";
import { normalDuty } from "@/lib/officials";
import { StatusBadge } from "../_lib/list";

export type TeamDocument = {
  team: string;
  kind: "statement" | "recommendation" | "official";
  id: string;
  title: string;
  duty: string;
  status: string;
  files: string;
};

/** Surat kontingen dan berkas coach/official yang sudah diunggah. */
export async function teamDocuments(teams: string[]) {
  if (!teams.length) return [];
  const ids = sql`(${sql.join(
    teams.map((id) => sql`${id}::uuid`),
    sql`, `,
  )})`;
  return (
    await db.execute<TeamDocument>(sql`
      select id team,'statement' kind,id,'Surat Pernyataan Kontingen' title,'' duty,
        statement_doc_status::text status,statement_letter_key files
      from contingents where id in ${ids} and statement_letter_key is not null
      union all
      select id,'recommendation',id,'Surat Rekomendasi Pengcab / Dojang','',
        recommendation_doc_status::text,recommendation_letter_key
      from contingents where id in ${ids} and recommendation_letter_key is not null
      union all
      select * from (select team,'official',id,name,duty,doc_status,concat_ws(',',photo_key,cert_key)
      from tournament.officials where team in ${ids} and doc_status<>'INCOMPLETE' and (photo_key is not null or cert_key is not null) order by name,id) o`)
  ).rows;
}

export function TeamDocuments({
  team,
  documents,
}: {
  team: string;
  documents: TeamDocument[];
}) {
  const waiting = documents.filter((d) => d.status === "PENDING").length;
  return (
    <Dialog
      title={`Berkas ${team}`}
      label={waiting ? `Berkas (${waiting} perlu cek)` : "Berkas"}
      className="btn-secondary"
      closeOnSubmit={false}
    >
      {documents.length === 0 ? (
        <p className="muted">Belum ada berkas yang siap diperiksa.</p>
      ) : (
        <ul className="space-y-4">
          {documents.map((doc) => (
            <li key={doc.kind + doc.id} className="subpanel space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>
                  {doc.title}
                  {doc.duty && ` · ${normalDuty(doc.duty)}`}
                </strong>
                <StatusBadge value={doc.status} />
              </div>
              <div className="flex flex-wrap gap-3">
                {doc.files.split(",").map((key) => (
                  <a
                    key={key}
                    className="accent"
                    href={`/api/files/${key}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {doc.kind !== "official"
                      ? "Buka surat"
                      : key.includes("/licences/")
                        ? "Lisensi"
                        : "Pas foto"}
                  </a>
                ))}
              </div>
              <form
                action={verifyTeamDocumentAction}
                className="flex flex-wrap items-center gap-2"
              >
                <input type="hidden" name="kind" value={doc.kind} />
                {/* Jangan beri nama "id": React membaca form.id saat menyertakan
                    nilai tombol yang ditekan. */}
                <input type="hidden" name="recordId" value={doc.id} />
                <input type="hidden" name="fileKey" value={doc.files} />
                <input
                  name="note"
                  maxLength={300}
                  aria-label={`Catatan penolakan ${doc.title}`}
                  placeholder="Catatan bila ditolak"
                  className="min-w-0 flex-1"
                />
                <button
                  type="submit"
                  name="decision"
                  value="VERIFIED"
                  disabled={doc.status === "VERIFIED"}
                >
                  Setujui
                </button>
                <button
                  type="submit"
                  name="decision"
                  value="REJECTED"
                  className="btn-danger"
                  disabled={doc.status === "REJECTED"}
                >
                  Tolak
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
