import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import type { Params } from "../_lib/list";
import LiveWorkspace from "./_components/workspace";

export default async function LivePage({ searchParams }: Params) {
  const [params, session] = await Promise.all([searchParams, requireSession()]);
  if (params.tab === "transfer" || session.role === "KONTINGEN") {
    const query = new URLSearchParams({ ...params, tab: "transfer" });
    redirect(`${session.role === "KONTINGEN" ? "/dashboard/athletes" : "/admin/athletes"}?${query}`);
  }
  return <LiveWorkspace searchParams={searchParams} />;
}
