import { eq, sql } from "drizzle-orm";
import { db, events } from "@/db";
import { RegistrationForm } from "./registration-form";

export async function RegistrationControls({
  id,
  admin,
}: {
  id: string;
  admin: boolean;
}) {
  const [event] = await db
    .select({
      status: events.status,
      open: events.registrationOpen,
      locked: sql<boolean>`tournament.is_locked(events)`,
    })
    .from(events)
    .where(eq(events.id, id));
  if (!event || event.locked) return null;
  const operation =
    event.status === "READY"
      ? ["publish", "Publikasikan Pendaftaran"]
      : event.status === "OPEN" && event.open
        ? ["lock", "Kunci Pendaftaran"]
        : event.status === "OPEN" && admin
          ? ["reopen", "Buka Kembali Pendaftaran"]
          : null;
  if (!operation) return null;
  return <RegistrationForm key={id + operation[0]} id={id} intent={operation[0]} label={operation[1]} />;
}
