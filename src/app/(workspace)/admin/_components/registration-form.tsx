"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { changeRegistration } from "./registration-action";

export function RegistrationForm({
  id,
  intent,
  label,
}: {
  id: string;
  intent: string;
  label: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(changeRegistration, {});
  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state.success]);

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="eventId" value={id} />
      <input type="hidden" name="intent" value={intent} />
      <button
        className="btn-secondary"
        type="submit"
        disabled={pending || state.success}
      >
        {pending ? "Menyimpan…" : label}
      </button>
      {state.error && (
        <p role="alert" className="alert-error">
          {state.error}
        </p>
      )}
    </form>
  );
}
