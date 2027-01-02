import { EventGallery } from "../../_components/event-gallery";
import { requireStaffSession } from "@/lib/auth";
import { listing, type Params } from "../../_lib/list";
import { SuratWorkspace } from "./_components/surat-editor";

export default async function AdminSuratTemplatesPage(props: Params) {
  await requireStaffSession();
  const params=await props.searchParams;
  if(params.view==="list") return <EventGallery title="Pengaturan Surat" path="/admin/templates/surat" params={params}/>;
  const { event } = await listing(props);

  return (
    <SuratWorkspace eventName={event?.name ?? "Belum ada event"} />
  );
}
