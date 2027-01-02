import { sql } from "drizzle-orm";
import { db } from "@/db";
import { athleteCode } from "./officials";

export type TeamMatch = {
  id: string;
  eventId: string;
  number: string;
  arena: string;
  day: string;
  time: string;
  classLabel: string;
  round: string;
  corner: "BLUE" | "RED";
  ours: string;
  oursIds: string;
  rival: string;
  rivalTeam: string;
  rivalIds: string;
  status: "DONE" | "SET" | "DRAFT";
};

/** Partai yang melibatkan atlet kontingen ini, urut menurut jadwal. */
export async function teamMatches(contingentId: string): Promise<TeamMatch[]> {
  const { rows } = await db.execute<Record<string, string | null>>(sql`
    with bouts as (
      select m.*, c.search_label,
        coalesce(pb.athletes,b.athletes) blue, coalesce(pb.team,b.team) blue_team, coalesce(pb.represented,b.represented) blue_rep,
        coalesce(pr.athletes,r.athletes) red, coalesce(pr.team,r.team) red_team, coalesce(pr.represented,r.represented) red_rep,
        (select string_agg(athlete_id::text,',') from competition_entry_athletes where entry_id=m.blue_entry_id) blue_ids,
        (select string_agg(athlete_id::text,',') from competition_entry_athletes where entry_id=m.red_entry_id) red_ids
      from matches m join competition_classes c on c.id=m.competition_class_id
      join contingents t on t.event_id=m.event_id and t.id=${contingentId} and t.status='UNLOCKED'
      left join tournament.sides b on b.entry=m.blue_entry_id
      left join tournament.sides r on r.entry=m.red_entry_id
      left join tournament.published_sides pb on m.published and pb.match_id=m.id and pb.entry=m.blue_entry_id
      left join tournament.published_sides pr on m.published and pr.match_id=m.id and pr.entry=m.red_entry_id
    )
    select * from bouts where ${contingentId} in (blue_rep,red_rep)
    order by scheduled nulls last,arena,match_number`);
  const codes = (ids: string | null) =>
    (ids ?? "").split(",").filter(Boolean).map(athleteCode).join(", ");
  return rows.map((m) => {
    const blue = m.blue_rep === contingentId;
    const [day = "", time = ""] = (m.scheduled ?? "").split("T");
    return {
      id: m.id!,
      eventId: m.event_id!,
      number: `${m.arena}-${m.match_number}`,
      arena: m.arena!,
      day,
      time: time.slice(0, 5),
      classLabel: m.search_label!,
      round: m.round_label!,
      corner: blue ? "BLUE" : "RED",
      ours: (blue ? m.blue : m.red) ?? "",
      oursIds: codes(blue ? m.blue_ids : m.red_ids),
      rival: (blue ? m.red : m.blue) ?? "",
      rivalTeam: (blue ? m.red_team : m.blue_team) ?? "",
      rivalIds: codes(blue ? m.red_ids : m.blue_ids),
      status:
        m.published || m.winner_corner
          ? "DONE"
          : m.scheduled && m.blue && m.red
            ? "SET"
            : "DRAFT",
    };
  });
}

export const dayLabel = (day: string) =>
  day
    ? new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      })
    : "Belum dijadwalkan";
