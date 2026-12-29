"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDateTr } from "@/lib/format";
import {
  addDaysToDateInput,
  toIstanbulDateKey,
} from "@/lib/maintenance-schedule";
import {
  completeMaintenancePlanAction,
  type CompleteMaintenanceActionState,
} from "@/server/actions/maintenance-plans";
import type { MaintenancePlanListItem } from "@/server/maintenance-plans";

type CompleteMaintenanceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: MaintenancePlanListItem;
};

const INITIAL_STATE: CompleteMaintenanceActionState = { status: "idle" };

export function CompleteMaintenanceDialog({
  open,
  onOpenChange,
  plan,
}: CompleteMaintenanceDialogProps) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    completeMaintenancePlanAction,
    INITIAL_STATE
  );

  const todayInput = toIstanbulDateKey(new Date());
  const [summary, setSummary] = useState(`${plan.title} tamamlandı`);
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [performedAt, setPerformedAt] = useState(todayInput);
  const [replacedParts, setReplacedParts] = useState("");
  const [cost, setCost] = useState("");
  const [details, setDetails] = useState("");

  const handledSuccessRef = useRef(false);

  useEffect(() => {
    if (state.status === "success" && state.message && !handledSuccessRef.current) {
      handledSuccessRef.current = true;
      toast.success(state.message);
      onOpenChange(false);
      router.refresh();
    }
  }, [state, onOpenChange, router]);

  const projectedNextDue = addDaysToDateInput(
    performedAt || todayInput,
    plan.intervalDays
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 text-status-success">
            <CheckCircle2 aria-hidden="true" className="size-5" />
            <DialogTitle>Periyodik Bakımı Tamamla</DialogTitle>
          </div>
          <DialogDescription>
            <strong className="text-foreground">
              {plan.machineCode} — {plan.machineName}
            </strong>{" "}
            için bakım kaydı oluşturulacak ve sonraki bakım tarihi otomatik olarak{" "}
            <strong className="text-foreground">{plan.intervalDays} gün</strong> ileri
            alınacaktır.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} noValidate className="space-y-4">
          <input type="hidden" name="planId" value={plan.id} />

          {state.status === "error" && state.message ? (
            <div
              role="alert"
              className="rounded-lg border border-status-danger/40 bg-status-danger/10 px-3.5 py-2.5 text-sm text-status-danger"
            >
              {state.message}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="complete-summary"
              className="block text-sm font-semibold text-foreground"
            >
              Yapılan İşlem Özeti <span className="text-status-danger">*</span>
            </label>
            <Input
              id="complete-summary"
              name="summary"
              required
              maxLength={200}
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              aria-invalid={Boolean(state.fieldErrors?.summary)}
            />
            {state.fieldErrors?.summary?.[0] ? (
              <p className="text-xs font-medium text-status-danger">
                {state.fieldErrors.summary[0]}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="complete-duration"
                className="block text-sm font-semibold text-foreground"
              >
                İşlem Süresi (Dakika) <span className="text-status-danger">*</span>
              </label>
              <Input
                id="complete-duration"
                name="durationMinutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={10080}
                required
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(event.target.value)}
                aria-invalid={Boolean(state.fieldErrors?.durationMinutes)}
              />
              {state.fieldErrors?.durationMinutes?.[0] ? (
                <p className="text-xs font-medium text-status-danger">
                  {state.fieldErrors.durationMinutes[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="complete-date"
                className="block text-sm font-semibold text-foreground"
              >
                Tamamlanma Tarihi
              </label>
              <Input
                id="complete-date"
                name="performedAt"
                type="date"
                value={performedAt}
                onChange={(event) => setPerformedAt(event.target.value)}
                aria-invalid={Boolean(state.fieldErrors?.performedAt)}
                aria-describedby={
                  state.fieldErrors?.performedAt?.[0] ? "complete-date-error" : undefined
                }
              />
              {state.fieldErrors?.performedAt?.[0] ? (
                <p id="complete-date-error" role="alert" className="text-xs font-medium text-status-danger">
                  {state.fieldErrors.performedAt[0]}
                </p>
              ) : null}
            </div>
          </div>

          {projectedNextDue ? (
            <div className="rounded-lg border border-status-info/30 bg-status-info/10 px-3.5 py-2.5 text-xs text-foreground">
              Yeni sonraki bakım tarihi:{" "}
              <strong className="font-mono">
                {formatDateTr(`${projectedNextDue}T12:00:00Z`)}
              </strong>{" "}
              (periyot: {plan.intervalDays} gün)
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="complete-parts"
                className="block text-sm font-semibold text-foreground"
              >
                Değiştirilen Parçalar
              </label>
              <Input
                id="complete-parts"
                name="replacedParts"
                maxLength={500}
                placeholder="Örn. Hava filtresi (1 adet)"
                value={replacedParts}
                onChange={(event) => setReplacedParts(event.target.value)}
                aria-invalid={Boolean(state.fieldErrors?.replacedParts)}
                aria-describedby={
                  state.fieldErrors?.replacedParts?.[0] ? "complete-parts-error" : undefined
                }
              />
              {state.fieldErrors?.replacedParts?.[0] ? (
                <p id="complete-parts-error" role="alert" className="text-xs font-medium text-status-danger">
                  {state.fieldErrors.replacedParts[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="complete-cost"
                className="block text-sm font-semibold text-foreground"
              >
                Bakım Maliyeti (TL)
              </label>
              <Input
                id="complete-cost"
                name="cost"
                inputMode="decimal"
                placeholder="Örn. 450"
                value={cost}
                onChange={(event) => setCost(event.target.value)}
                aria-invalid={Boolean(state.fieldErrors?.cost)}
              />
              {state.fieldErrors?.cost?.[0] ? (
                <p id="complete-cost-error" role="alert" className="text-xs font-medium text-status-danger">
                  {state.fieldErrors.cost[0]}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="complete-details"
              className="block text-sm font-semibold text-foreground"
            >
              Teknisyen Notları
            </label>
            <textarea
              id="complete-details"
              name="details"
              rows={3}
              maxLength={2000}
              placeholder="Ölçüm sonuçları, gözlemler veya bir sonraki bakım için notlar..."
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              aria-invalid={Boolean(state.fieldErrors?.details)}
              aria-describedby={
                state.fieldErrors?.details?.[0] ? "complete-details-error" : undefined
              }
              className="w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
            {state.fieldErrors?.details?.[0] ? (
              <p id="complete-details-error" role="alert" className="text-xs font-medium text-status-danger">
                {state.fieldErrors.details[0]}
              </p>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 aria-hidden="true" className="size-4" />
              )}
              <span>Bakımı Tamamla</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
