import { recentNotifications } from "../_components/notifications";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { ContingentWorkspace } from "../_components/contingent-workspace";
import { Organizer, type EventOption } from "../_components/organizer";


export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireSession();
  if (staff.role === "KONTINGEN")
    return (
      <ContingentWorkspace session={staff}>{children}</ContingentWorkspace>
    );
  const events = (
    await db.execute<EventOption>(sql`select id,name,slug,zone,registration_open as "registrationOpen",
 to_char(tournament.deadline(events) at time zone zone,'DD Mon YYYY · HH24:MI') deadline,
 extract(epoch from tournament.deadline(events))*1000 expires,
 to_char(unlocked_until at time zone zone,'DD Mon YYYY · HH24:MI') "unlockedUntil",
 extract(epoch from unlocked_until)*1000 "unlockedExpires",
 (select count(*) from invoices i join contingents t on t.id=i.contingent_id where t.event_id=events.id and i.status='WAITING_CONFIRMATION') payments,
 (select count(*) from athletes a join contingents t on t.id=a.contingent_id where t.event_id=events.id and a.doc_status='PENDING') documents,
 (select count(*) from tournament.transfers tr where tr.event_id=events.id and tr.status in ('PENDING','DISPUTED')) transfers
 from events order by created_at desc,id`)
  ).rows;
  return (
    <Organizer events={events} name={staff.name} role={staff.role} impersonating={!!staff.impersonatorId} notifications={await recentNotifications(staff)}>
      {children}
    </Organizer>
  );
}
