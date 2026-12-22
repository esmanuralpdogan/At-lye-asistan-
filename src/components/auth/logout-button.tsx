"use client";

import { LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/server/actions/auth";
import { cn } from "@/lib/utils";

type LogoutButtonProps = {
  compact?: boolean;
  className?: string;
};

function SubmitLogoutButton({ compact, className }: LogoutButtonProps) {
  const { pending } = useFormStatus();

  if (compact) {
    return (
      <Button
        type="submit"
        variant="outline"
        size="icon"
        disabled={pending}
        aria-label={pending ? "Çıkış yapılıyor" : "Çıkış yap"}
        title="Çıkış Yap"
        className={className}
      >
        <LogOut aria-hidden="true" className="size-4" />
      </Button>
    );
  }

  return (
    <Button
      type="submit"
      variant="outline"
      disabled={pending}
      className={cn("w-full justify-center", className)}
    >
      <LogOut aria-hidden="true" className="size-4" />
      <span>{pending ? "Çıkış yapılıyor..." : "Çıkış Yap"}</span>
    </Button>
  );
}

export function LogoutButton({ compact = false, className }: LogoutButtonProps) {
  return (
    <form action={logoutAction}>
      <SubmitLogoutButton compact={compact} className={className} />
    </form>
  );
}
