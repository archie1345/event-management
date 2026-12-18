import type { Params } from "../list";
import LiveWorkspace from "../live/workspace";

export default function SchedulePage({ searchParams }: Params) {
  return <LiveWorkspace searchParams={searchParams} scheduleOnly />;
}
