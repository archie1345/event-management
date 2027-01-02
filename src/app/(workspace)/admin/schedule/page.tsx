import type { Params } from "../_lib/list";
import LiveWorkspace from "../live/_components/workspace";

export default function SchedulePage({ searchParams }: Params) {
  return <LiveWorkspace searchParams={searchParams} scheduleOnly />;
}
