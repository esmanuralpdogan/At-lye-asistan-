"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { assignFaultTechnicianAction } from "@/server/actions/faults";

type ClaimFaultButtonProps = {
  faultId: string;
  currentUserId: string;
};

export function ClaimFaultButton({ faultId, currentUserId }: ClaimFaultButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClaim() {
    startTransition(async () => {
      try {
        const result = await assignFaultTechnicianAction({
          faultId,
          assigneeId: currentUserId,
        });

        if (result.status === "error") {
          toast.error(result.message);
          return;
        }

        toast.success(result.message);
        router.refresh();
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  }

  return (
    <Button
      type="button"
      size="lg"
      onClick={handleClaim}
      disabled={isPending}
      className="w-full shrink-0 sm:w-auto"
    >
      {isPending ? (
        <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
      ) : (
        <UserCheck aria-hidden="true" className="size-4" />
      )}
      <span>{isPending ? "Alınıyor..." : "İşi Üzerime Al"}</span>
    </Button>
  );
}
