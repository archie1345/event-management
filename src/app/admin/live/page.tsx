import type { Params } from "../list";
import LiveWorkspace from "./workspace";

export default function LivePage({ searchParams }: Params) {
  return <LiveWorkspace searchParams={searchParams} />;
}
