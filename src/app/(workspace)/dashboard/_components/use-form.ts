"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ActionState } from "@/actions/auth-actions";

/**
 * Kirim form tanpa mengosongkan isian ketika server menolak data.
 * Sengaja tidak memakai useActionState: di Next 15.5 status "pending" kadang
 * tidak pernah selesai meskipun server sudah menjawab.
 */
export function useForm(
  action: (state: ActionState, form: FormData) => Promise<ActionState>,
  onSuccess?: (message: string) => void,
) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({});
  const [pending, setPending] = useState(false);
  return {
    state,
    error: state.error,
    pending,
    async onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      setPending(true);
      setState({});
      try {
        const result = await action({}, form);
        setState(result);
        if (result.success) {
          onSuccess?.(result.success);
          router.refresh();
        }
      } catch {
        setState({
          error: "Koneksi terputus. Muat ulang halaman lalu coba lagi.",
        });
      } finally {
        setPending(false);
      }
    },
  };
}
