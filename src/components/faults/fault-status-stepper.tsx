import {
  Archive,
  Check,
  CheckCircle2,
  CircleAlert,
  Search,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { FaultStatus } from "@/generated/prisma/enums";
import { FAULT_WORKFLOW_STEPS, getFaultStepIndex } from "@/lib/fault-workflow";
import { cn } from "@/lib/utils";

const STEP_ICONS: Record<FaultStatus, LucideIcon> = {
  [FaultStatus.OPEN]: CircleAlert,
  [FaultStatus.INVESTIGATING]: Search,
  [FaultStatus.IN_PROGRESS]: Wrench,
  [FaultStatus.RESOLVED]: CheckCircle2,
  [FaultStatus.CLOSED]: Archive,
};

type FaultStatusStepperProps = {
  currentStatus: FaultStatus;
  className?: string;
};

/**
 * Arızanın AÇIK -> İNCELENİYOR -> ÇÖZÜLÜYOR -> ÇÖZÜLDÜ -> KAPALI ilerlemesini
 * görsel olarak gösteren erişilebilir ve duyarlı durum çubuğu (stepper).
 */
export function FaultStatusStepper({ currentStatus, className }: FaultStatusStepperProps) {
  const activeIndex = getFaultStepIndex(currentStatus);
  const activeStep = FAULT_WORKFLOW_STEPS[activeIndex] ?? FAULT_WORKFLOW_STEPS[0];
  const progressPercent = Math.round(
    (activeIndex / Math.max(1, FAULT_WORKFLOW_STEPS.length - 1)) * 100
  );

  return (
    <section
      aria-label="Arıza ilerleme durumu"
      className={cn(
        "rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-foreground-muted uppercase">
            İş Akışı İlerlemesi
          </p>
          <p className="mt-0.5 text-sm font-semibold text-foreground">
            Adım {activeStep.stepNumber} / {FAULT_WORKFLOW_STEPS.length}: {activeStep.label}
          </p>
        </div>
        <p className="text-xs text-foreground-muted">{activeStep.description}</p>
      </div>

      {/* Mobil kompakt ilerleme çubuğu */}
      <div className="mt-3 sm:hidden">
        <div
          role="progressbar"
          aria-valuenow={activeStep.stepNumber}
          aria-valuemin={1}
          aria-valuemax={FAULT_WORKFLOW_STEPS.length}
          aria-label={`Arıza ilerlemesi: ${activeStep.label}`}
          className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              currentStatus === FaultStatus.CLOSED || currentStatus === FaultStatus.RESOLVED
                ? "bg-status-success"
                : "bg-primary"
            )}
            style={{ width: `${Math.max(12, progressPercent)}%` }}
          />
        </div>
      </div>

      {/* 5 Aşamalı Adım Listesi */}
      <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5 sm:gap-0">
        {FAULT_WORKFLOW_STEPS.map((step, index) => {
          const isCompleted =
            index < activeIndex ||
            (currentStatus === FaultStatus.CLOSED && index === activeIndex);
          const isCurrent = index === activeIndex && currentStatus !== FaultStatus.CLOSED;
          const StepIcon = STEP_ICONS[step.status];

          return (
            <li
              key={step.status}
              aria-current={index === activeIndex ? "step" : undefined}
              className="relative flex items-center gap-3 sm:flex-col sm:items-center sm:gap-2 sm:text-center"
            >
              {/* Yatay bağlantı çizgisi (masaüstü / tablet) */}
              {index < FAULT_WORKFLOW_STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "hidden sm:block sm:absolute sm:top-5 sm:left-[calc(50%+1.35rem)] sm:h-0.5 sm:w-[calc(100%-2.7rem)]",
                    index < activeIndex ? "bg-status-success" : "bg-border"
                  )}
                />
              ) : null}

              {/* Adım Dairesi */}
              <span
                className={cn(
                  "relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                  isCompleted &&
                    "border-status-success bg-status-success text-status-success-foreground",
                  isCurrent &&
                    "border-primary bg-primary/12 text-primary ring-4 ring-primary/15",
                  !isCompleted &&
                    !isCurrent &&
                    "border-border bg-surface-muted text-foreground-muted"
                )}
              >
                {isCompleted ? (
                  <Check aria-hidden="true" className="size-5" />
                ) : (
                  <StepIcon aria-hidden="true" className="size-4" />
                )}
              </span>

              {/* Etiket */}
              <div className="min-w-0 flex-1 sm:flex-initial">
                <p
                  className={cn(
                    "text-sm leading-tight font-semibold",
                    isCurrent && "text-primary",
                    isCompleted && "text-foreground",
                    !isCompleted && !isCurrent && "text-foreground-muted"
                  )}
                >
                  {step.label}
                </p>
                <p className="mt-0.5 text-xs text-foreground-muted sm:hidden">
                  {index === activeIndex
                    ? "Mevcut aşama"
                    : isCompleted
                      ? "Tamamlandı"
                      : "Bekliyor"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
