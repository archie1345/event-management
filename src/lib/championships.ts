import { cache } from "react";
import { db, events } from "@/db";
import { desc, inArray } from "drizzle-orm";

import { registrationIsOpen } from "./event-registration";

export const championships = cache(() => {
  return db
    .select({
      id: events.id,
      name: events.name,
      date: events.eventDateLabel,
      location: events.location,
      fee: events.contingentFee,
      open: registrationIsOpen,
    })
    .from(events)
    .where(inArray(events.status, ["OPEN", "DONE"]))
    .orderBy(desc(events.createdAt), events.id);
});
