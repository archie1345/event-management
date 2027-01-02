import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaffSession } from "@/lib/auth";
import { listing, type Params } from "../../_lib/list";
import { Draw, type Candidate } from "./draw";

export default async function RandomWeighIn(props: Params) {
  await requireStaffSession();
  const {id}=await listing(props);
  const candidates=(await db.execute<Candidate>(sql`
    select a.entry,a.athlete,a.name,a.team,a.code,c.max_weight_kg as maximum
    from tournament.entrants a join competition_classes c on c.id=a.class_id
    join weigh_in_logs w on w.entry_id=a.entry and w.athlete_id=a.athlete
    where a.event_id=${id} and a.discipline='KYORUGI' and w.result='PASSED'
    order by a.code,a.name`)).rows;
  return <Draw key={id} candidates={candidates}/>;
}
