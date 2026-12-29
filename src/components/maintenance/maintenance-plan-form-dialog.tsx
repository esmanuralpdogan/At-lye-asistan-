"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, Save } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { isoToDateInputValue } from "@/lib/format";
import {
  addDaysToDateInput,
  PERIOD_PRESET_DAYS,
  toIstanbulDateKey,
} from "@/lib/maintenance-schedule";
import {
  createMaintenancePlanAction,
  updateMaintenancePlanAction,
  type MaintenancePlanFormActionState,
} from "@/server/actions/maintenance-plans";
import type {
  MaintenanceMachineOption,
  MaintenancePlanListItem,
} from "@/server/maintenance-plans";

type MaintenancePlanFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  machines: MaintenanceMachineOption[];
  /** Düzenleme modundaysa mevcut plan bilgisi verilir. */
  plan?: MaintenancePlanListItem | null;
  /** Makine kartından açıldığında makineyi önceden seçer. */
  defaultMachineId?: string;
};

const INITIAL_STATE: MaintenancePlanFormActionState = { status: "idle" };

function computeDefaultNextDue(days: number): string {
  const today = toIstanbulDateKey(new Date());
  return addDaysToDateInput(today, days);
}

export function MaintenancePlanFormDialog({
  open,
  onOpenChange,
  machines,
  plan,
  defaultMachineId,
}: MaintenancePlanFormDialogProps) {
  const router = useRouter();
  const isEditing = Boolean(plan);

  const boundAction = plan
    ? updateMaintenancePlanAction.bind(null, plan.id)
    : createMaintenancePlanAction;

  const [state, formAction, isPending] = useActionState(boundAction, INITIAL_STATE);

  const [machineId, setMachineId] = useState(
    plan?.machineId ?? defaultMachineId ?? machines[0]?.id ?? ""
  );
  const [title, setTitle] = useState(plan?.title ?? "");
  const [description, setDescription] = useState(plan?.description ?? "");
  const [intervalDays, setIntervalDays] = useState(
    plan ? String(plan.intervalDays) : "30"
  );
  const [lastCompletedAt, setLastCompletedAt] = useState(
    plan ? isoToDateInputValue(plan.lastCompletedAt) : ""
  );
  const [nextDueAt, setNextDueAt] = useState(
    plan ? isoToDateInputValue(plan.nextDueAt) : computeDefaultNextDue(30)
  );
  const [isActive, setIsActive] = useState(plan ? plan.isActive : true);

  const handledSuccessRef = useRef<string | null>(null);

  useEffect(() => {
    if (state.status === "success" && state.message) {
      const marker = `${state.planId ?? ""}:${state.message}`;
      if (handledSuccessRef.current !== marker) {
        handledSuccessRef.current = marker;
        toast.success(state.message);
        onOpenChange(false);
        router.refresh();
      }
    }
  }, [state, onOpenChange, router]);

  const recalcNextDue = (nextLastDate: string, nextPeriodStr: string) => {
    const period = Number(nextPeriodStr);
    if (!Number.isInteger(period) || period < 1 || period > 3650) {
      return;
    }
    const baseDate = nextLastDate || toIstanbulDateKey(new Date());
    const computed = addDaysToDateInput(baseDate, period);
    if (computed) {
      setNextDueAt(computed);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <CalendarClock aria-hidden="true" className="size-5" />
            <DialogTitle>
              {isEditing ? "Bakım Planını Düzenle" : "Yeni Periyodik Bakım Planı"}
            </DialogTitle>
          </div>
          <DialogDescription>
            Makine için bakım periyodunu ve bir sonraki bakım tarihini belirleyin. Plan
            tarihi yaklaştığında uygulama içi ve e-posta hatırlatmaları otomatik üretilir.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} noValidate className="space-y-4">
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
              htmlFor="plan-machine"
              className="block text-sm font-semibold text-foreground"
            >
              Makine <span className="text-status-danger">*</span>
            </label>
            <select
              id="plan-machine"
              name="machineId"
              required
              value={machineId}
              onChange={(event) => setMachineId(event.target.value)}
              aria-invalid={Boolean(state.fieldErrors?.machineId)}
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <option value="" disabled>
                Makine seçin
              </option>
              {machines.map((machine) => (
                <option key={machine.id} value={machine.id}>
                  {machine.code} — {machine.name}
                  {machine.location ? ` (${machine.location})` : ""}
                </option>
              ))}
            </select>
            {state.fieldErrors?.machineId?.[0] ? (
              <p className="text-xs font-medium text-status-danger">
                {state.fieldErrors.machineId[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="plan-title"
              className="block text-sm font-semibold text-foreground"
            >
              Bakım Planı Başlığı <span className="text-status-danger">*</span>
            </label>
            <Input
              id="plan-title"
              name="title"
              required
              maxLength={120}
              placeholder="Örn. Aylık hava filtresi ve yağ seviyesi kontrolü"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-invalid={Boolean(state.fieldErrors?.title)}
            />
            {state.fieldErrors?.title?.[0] ? (
              <p className="text-xs font-medium text-status-danger">
                {state.fieldErrors.title[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="plan-interval"
              className="block text-sm font-semibold text-foreground"
            >
              Bakım Periyodu (Gün) <span className="text-status-danger">*</span>
            </label>
            <Input
              id="plan-interval"
              name="intervalDays"
              type="number"
              inputMode="numeric"
              min={1}
              max={3650}
              required
              value={intervalDays}
              onChange={(event) => {
                const next = event.target.value;
                setIntervalDays(next);
                if (!isEditing) {
                  recalcNextDue(lastCompletedAt, next);
                }
              }}
              aria-invalid={Boolean(state.fieldErrors?.intervalDays)}
            />
            <div className="flex flex-wrap gap-1.5">
              {PERIOD_PRESET_DAYS.map((preset) => {
                const selected = intervalDays === String(preset.days);
                return (
                  <button
                    key={preset.days}
                    type="button"
                    onClick={() => {
                      const next = String(preset.days);
                      setIntervalDays(next);
                      recalcNextDue(lastCompletedAt, next);
                    }}
                    className={
                      selected
                        ? "min-h-11 rounded-full border border-primary bg-primary/12 px-3 text-xs font-semibold text-primary"
                        : "min-h-11 rounded-full border border-border bg-surface-muted px-3 text-xs font-medium text-foreground-muted hover:text-foreground"
                    }
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            {state.fieldErrors?.intervalDays?.[0] ? (
              <p className="text-xs font-medium text-status-danger">
                {state.fieldErrors.intervalDays[0]}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="plan-last-completed"
                className="block text-sm font-semibold text-foreground"
              >
                Son Bakım Tarihi
              </label>
              <Input
                id="plan-last-completed"
                name="lastCompletedAt"
                type="date"
                value={lastCompletedAt}
                onChange={(event) => {
                  const next = event.target.value;
                  setLastCompletedAt(next);
                  recalcNextDue(next, intervalDays);
                }}
                aria-invalid={Boolean(state.fieldErrors?.lastCompletedAt)}
              />
              <p className="text-xs text-foreground-muted">
                Seçilirse sonraki bakım tarihi periyoda göre otomatik hesaplanır.
              </p>
              {state.fieldErrors?.lastCompletedAt?.[0] ? (
                <p className="text-xs font-medium text-status-danger">
                  {state.fieldErrors.lastCompletedAt[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="plan-next-due"
                className="block text-sm font-semibold text-foreground"
              >
                Sonraki Bakım Tarihi <span className="text-status-danger">*</span>
              </label>
              <Input
                id="plan-next-due"
                name="nextDueAt"
                type="date"
                required
                value={nextDueAt}
                onChange={(event) => setNextDueAt(event.target.value)}
                aria-invalid={Boolean(state.fieldErrors?.nextDueAt)}
              />
              {state.fieldErrors?.nextDueAt?.[0] ? (
                <p className="text-xs font-medium text-status-danger">
                  {state.fieldErrors.nextDueAt[0]}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="plan-description"
              className="block text-sm font-semibold text-foreground"
            >
              Kontrol Listesi / Açıklama
            </label>
            <textarea
              id="plan-description"
              name="description"
              rows={3}
              maxLength={1000}
              placeholder="Bakımda kontrol edilecek noktaları veya parça bilgilerini yazabilirsiniz..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
            />
            {state.fieldErrors?.description?.[0] ? (
              <p className="text-xs font-medium text-status-danger">
                {state.fieldErrors.description[0]}
              </p>
            ) : null}
          </div>

          <input type="hidden" name="isActive" value={isActive ? "true" : "false"} />
          <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface-muted/60 px-3.5 py-3">
            <div className="space-y-0.5">
              <label
                htmlFor="plan-active-switch"
                className="text-sm font-semibold text-foreground"
              >
                Plan Aktif
              </label>
              <p className="text-xs text-foreground-muted">
                Pasif planlar için hatırlatma ve e-posta bildirimi üretilmez.
              </p>
            </div>
            <Switch
              id="plan-active-switch"
              checked={isActive}
              onCheckedChange={setIsActive}
            />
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
            <Button type="submit" disabled={isPending || machines.length === 0}>
              {isPending ? (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="size-4" />
              )}
              <span>{isEditing ? "Değişiklikleri Kaydet" : "Planı Oluştur"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
