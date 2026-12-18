import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Organizer } from "@/app/admin/organizer";
import { contingents, db } from "@/db";
import type { SessionPayload } from "@/lib/auth";
import "@/app/admin/organizer.css";

export async function ContingentWorkspace({
  session,
  requireContingent = false,
  children,
}: {
  session: SessionPayload;
  requireContingent?: boolean;
  children: React.ReactNode;
}) {
  const [contingent] = session.contingentId
    ? await db.select({
        name: contingents.name,
        city: contingents.city,
        province: contingents.province,
        status: contingents.status,
      }).from(contingents).where(eq(contingents.id, session.contingentId))
    : [];

  if (requireContingent && !contingent) redirect("/login");

  return (
    <Organizer
      events={[]}
      name={session.name}
      role={session.role}
      contingent={contingent && {
        name: contingent.name,
        location: [contingent.city, contingent.province].filter(Boolean).join(", "),
        status: contingent.status,
      }}
    >
      {children}
    </Organizer>
  );
}
