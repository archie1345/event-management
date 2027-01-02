import { championships } from "@/lib/championships";
import RegisterForm from "./register-form";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const events = (await championships()).filter((e) => e.open);
  const { event } = await searchParams;
  return (
    <RegisterForm
      options={events.map(({ id, name }) => ({ id, name }))}
      selected={
        events.find((e) => e.id === event)?.id ??
        (events.length === 1 ? events[0].id : "")
      }
    />
  );
}
