import { redirect } from "next/navigation";
import { ContingentWorkspace } from "../_components/contingent-workspace";
import { requireSession } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  if (session.role !== "KONTINGEN" || !session.contingentId) {
    redirect("/admin");
  }

  return (
    <ContingentWorkspace session={session} requireContingent>
      {children}
    </ContingentWorkspace>
  );
}
