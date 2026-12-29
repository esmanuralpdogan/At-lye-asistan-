"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { archiveMachineAction, restoreMachineAction } from "@/server/actions/machines";

type MachineArchiveActionProps = {
  machineId: string;
  machineName: string;
  machineCode: string;
  isArchived: boolean;
  compact?: boolean;
};

/**
 * Makine silme yerine güvenli arşivleme ve arşivden geri alma bileşeni.
 * Arşivleme işlemi onay penceresi ister; işlem sonrası bildirimden tek dokunuşla geri alınabilir.
 */
export function MachineArchiveAction({
  machineId,
  machineName,
  machineCode,
  isArchived,
  compact = false,
}: MachineArchiveActionProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleRestore() {
    startTransition(async () => {
      try {
        const result = await restoreMachineAction(machineId);
        if (result.status === "success") {
          toast.success(result.message);
          router.refresh();
        } else {
          toast.error(result.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  }

  function handleConfirmArchive() {
    startTransition(async () => {
      try {
        const result = await archiveMachineAction(machineId);
        if (result.status === "success") {
          setOpen(false);
          toast.success(result.message, {
            action: {
              label: "Geri Al",
              onClick: () => {
                void restoreMachineAction(machineId)
                  .then((restoreResult) => {
                    if (restoreResult.status === "success") {
                      toast.success(restoreResult.message);
                      router.refresh();
                    } else {
                      toast.error(restoreResult.message);
                    }
                  })
                  .catch(() => {
                    toast.error("Bağlantı kurulamadı. Geri alma işlemi tamamlanamadı.");
                  });
              },
            },
          });
          router.refresh();
        } else {
          toast.error(result.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  }

  if (isArchived) {
    return (
      <Button
        type="button"
        variant="outline"
        size={compact ? "sm" : "default"}
        disabled={isPending}
        onClick={handleRestore}
        className="border-status-success/40 text-status-success hover:bg-status-success/10 hover:text-status-success"
      >
        {isPending ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <ArchiveRestore aria-hidden="true" className="size-4" />
        )}
        <span>{isPending ? "Geri alınıyor..." : "Arşivden Geri Al"}</span>
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={compact ? "sm" : "default"}
          className="border-status-danger/40 text-status-danger hover:bg-status-danger/10 hover:text-status-danger"
        >
          <Archive aria-hidden="true" className="size-4" />
          <span>Arşivle</span>
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Makineyi arşivlemek istiyor musunuz?</DialogTitle>
          <DialogDescription>
            <strong className="font-semibold text-foreground">
              {machineName} ({machineCode})
            </strong>{" "}
            kalıcı olarak silinmeyecek, yalnızca aktif makine listesinden kaldırılacaktır. Geçmiş
            arıza ve bakım kayıtları korunur; istediğiniz zaman arşiv görünümünden tek tıkla geri
            alabilirsiniz.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline" disabled={isPending}>
              Vazgeç
            </Button>
          </DialogClose>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirmArchive}
          >
            {isPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Archive aria-hidden="true" className="size-4" />
            )}
            <span>{isPending ? "Arşivleniyor..." : "Evet, Arşivle"}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
