"use client";
import { useActionState, type ReactNode } from "react";
import { manage, submitPublic } from "@/lib/portal/actions";
export default function PortalForm({
  admin = false,
  button,
  children,
}: {
  admin?: boolean;
  button: string;
  children: ReactNode;
}) {
  const [state, action, pending] = useActionState(
    admin ? manage : submitPublic,
    { ok: false, message: "" },
  );
  return (
    <form action={action} className="fields my-6">
      {children}
      <button className="cta" disabled={pending}>
        {pending ? "Saving…" : button}
      </button>
      <p role="status">{state.message}</p>
    </form>
  );
}
