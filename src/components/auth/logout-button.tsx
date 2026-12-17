"use client";

import { useFormStatus } from "react-dom";
import { logoutAction } from "@/server/actions/auth";

function SubmitLogoutButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Çıkış yapılıyor..." : "Çıkış Yap"}
    </button>
  );
}

export function LogoutButton() {
  return (
    <form action={logoutAction}>
      <SubmitLogoutButton />
    </form>
  );
}
