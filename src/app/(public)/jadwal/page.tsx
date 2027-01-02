import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { championships } from "@/lib/championships";
import { ArenaRefresh } from "@/components/arena-refresh";
import { Badge } from "@/components/ui";

type Bout = {
  id: string;
  arena: string;
  number: number;
  category: string;
  blue: string;
  red: string;
  scheduled: string;
  position: number;
};

export default async function Schedule({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; arena?: string; q?: string }>;
}) {
  const params = await searchParams;
  const events = await championships();
  const event = events.find((e) => e.id === params.event) ?? events[0];
  const bouts = event
    ? (
        await db.execute<Bout>(sql`
    select m.id,m.arena,m.match_number as number,m.scheduled,
    concat_ws(' · ',c.code,m.round_label) as category,
    concat_ws(' · ',b.athletes,b.team) blue,concat_ws(' · ',r.athletes,r.team) red,
    row_number() over(partition by m.arena order by m.scheduled,m.match_number)::int as position
    from matches m join competition_classes c on c.id=m.competition_class_id
    left join tournament.sides b on b.entry=m.blue_entry_id
    left join tournament.sides r on r.entry=m.red_entry_id
    where m.event_id=${event.id} and m.scheduled is not null and m.winner_corner is null and not m.published
    order by m.scheduled,m.match_number,m.arena`)
      ).rows
    : [];
  const first = bouts.filter((b) => b.position === 1);
  const arenas = Array.from(new Set(bouts.map((b) => b.arena))).sort();
  const q = params.q?.trim().toLowerCase() ?? "";
  const queue = bouts.filter(
    (b) =>
      (!params.arena || b.arena === params.arena) &&
      [b.arena + "-" + b.number, b.category, b.blue, b.red]
        .join(" ")
        .toLowerCase()
        .includes(q),
  );

  return (
    <>
      <ArenaRefresh />
      <section className="public-hero">
        <div className="wrap flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="eyebrow">Pusat Informasi Kejuaraan</p>
            <h1>Urutan Pertandingan</h1>
            <p>
              Pantau antrean partai aktif dan jadwal pertandingan per arena
              (diperbarui otomatis setiap 10 detik).
            </p>
          </div>
          {event && (
            <div className="grid w-full gap-1.5 rounded-lg border border-white/20 bg-white/10 p-4 sm:max-w-sm">
              <small className="text-xs font-semibold uppercase tracking-wider text-white/80">
                KEJUARAAN AKTIF
              </small>
              <strong className="text-sm font-bold text-white">
                {event.name}
              </strong>
              <span className="flex items-center gap-2 text-xs text-white/90 tabular-nums">
                <img
                  width={16}
                  height={16}
                  className="size-4 shrink-0 invert"
                  alt=""
                  src="/joonbi/BsBsCalendar4Event.svg"
                />
                {event.date}
              </span>
              <span className="text-xs text-white/80">{event.location}</span>
            </div>
          )}
        </div>
      </section>

      <section className="bg-[var(--color-canvas)] block-section">
        <div className="wrap space-y-4">
          <h2>Partai Terdekat per Arena</h2>
          {first.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-sm">
              Belum ada partai aktif dalam antrean arena.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {first.map((b) => (
                <article
                  key={b.id}
                  className="grid gap-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="navy">Arena {b.arena}</Badge>
                    <span className="text-xs font-mono tabular-nums">
                      {b.scheduled.replace("T", " ")}
                    </span>
                  </div>
                  <h3 className="tabular-nums">
                    Partai {b.arena}-{b.number}
                  </h3>
                  <p className="text-xs">{b.category}</p>
                  <div className="flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-950">
                    <Badge variant="chong">CHONG</Badge>
                    <span className="font-medium truncate">{b.blue || "TBD"}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-950">
                    <Badge variant="hong">HONG</Badge>
                    <span className="font-medium truncate">{b.red || "TBD"}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="wrap block-section space-y-4">
        <div>
          <h2>Daftar Antrean Partai</h2>
          <p>Cari nomor partai, nama atlet, atau saring berdasarkan arena.</p>
        </div>

        <form className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="event" value={event?.id ?? ""} />
          {["", ...arenas].map((a) => {
            const active = (params.arena ?? "") === a;
            return (
              <button
                key={a || "all"}
                name="arena"
                value={a}
                className={`rounded-md border px-3.5 h-10 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-white"
                    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-canvas)]"
                }`}
              >
                {a ? `Arena ${a}` : "Semua Arena"}
              </button>
            );
          })}
          <input
            type="search"
            name="q"
            defaultValue={params.q}
            aria-label="Cari partai"
            placeholder="Cari nomor partai atau nama atlet…"
            className="min-w-[200px] grow rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 h-10 text-sm sm:ml-auto sm:max-w-xs"
          />
          <button className="cta" name="arena" value={params.arena ?? ""}>
            Cari
          </button>
        </form>

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden text-sm">
          <div className="hidden grid-cols-[1fr_2fr_2fr_2fr_1.4fr] border-b border-[var(--color-border)] bg-[var(--color-canvas)] px-4 py-3 text-xs font-semibold md:grid">
            <span>Partai</span>
            <span>Kelas & Babak</span>
            <span>Sudut Biru (Chong)</span>
            <span>Sudut Merah (Hong)</span>
            <span>Jadwal</span>
          </div>
          {queue.map((b) => (
            <div
              key={b.id}
              className="grid gap-1 border-b last:border-b-0 border-[var(--color-border)] px-4 py-3 md:grid-cols-[1fr_2fr_2fr_2fr_1.4fr] items-center"
            >
              <strong className="tabular-nums">
                {b.arena}-{b.number}
              </strong>
              <span className="text-xs">{b.category}</span>
              <span className="text-blue-800 font-medium text-xs">
                {b.blue || "TBD"}
              </span>
              <span className="text-red-800 font-medium text-xs">
                {b.red || "TBD"}
              </span>
              <span className="text-xs font-mono tabular-nums">
                {b.scheduled.replace("T", " ")}
              </span>
            </div>
          ))}
          {!queue.length && (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada partai yang sesuai dengan filter.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
          <span>
            Urutan partai mengikuti pembaruan resmi meja pertandingan di arena.
          </span>
          <Link className="font-semibold text-[var(--color-accent)]" href="/#kejuaraan">
            ‹ Kembali ke Daftar Kejuaraan
          </Link>
        </div>
      </section>
    </>
  );
}
