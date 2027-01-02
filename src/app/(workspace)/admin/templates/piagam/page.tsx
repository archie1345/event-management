import { and, eq, inArray } from "drizzle-orm";
import { db, documentTemplates } from "@/db";
import { readCardTemplate } from "@/lib/certificate-template";
import { EventGallery } from "../../_components/event-gallery";
import { requireStaffSession } from "@/lib/auth";
import { listing, type Params } from "../../_lib/list";
import { PiagamWorkspace } from "./_components/piagam-editor";

export default async function AdminPiagamTemplatesPage(props: Params) {
  await requireStaffSession();
  const params=await props.searchParams;
  if(params.view==="list") return <EventGallery title="Pengaturan Piagam & ID Card" path="/admin/templates/piagam" params={params}/>;
  const { event } = await listing(props);

  if (!event) return <p>Belum ada event.</p>;
  const rows = await db.select().from(documentTemplates).where(and(
    eq(documentTemplates.eventId, event.id),
    inArray(documentTemplates.kind, ["ID_CARD", "PIAGAM"]),
  )).orderBy(documentTemplates.createdAt);
  const templates = rows.flatMap((row) => {
    const template = readCardTemplate(row);
    return template ? [template] : [];
  });

  return <PiagamWorkspace key={event.id} eventId={event.id} eventName={event.name} initialTemplates={templates} />;
}
