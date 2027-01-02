import { sql } from "drizzle-orm";

export const registrationIsOpen = sql<boolean>`(
  events.status = 'OPEN'
  and events.registration_open
  and coalesce(events.registration_start_date <= (now() at time zone events.zone)::date::text, true)
  and coalesce(events.registration_end_date >= (now() at time zone events.zone)::date::text, true)
  and not tournament.is_locked(events)
)`;
