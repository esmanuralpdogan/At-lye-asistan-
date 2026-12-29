"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, CheckCircle2, Plus } from "lucide-react";
import { CompleteMaintenanceDialog } from "@/components/maintenance/complete-maintenance-dialog";
import { MaintenancePlanFormDialog } from "@/components/maintenance/maintenance-plan-form-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MaintenancePlanDueBadge } from "@/components/ui/status-badges";
import { formatDateTr } from "@/lib/format";
import { formatMaintenancePeriodTr } from "@/lib/maintenance-schedule";
import type {
  MaintenanceMachineOption,
  MaintenancePlanListItem,
} from "@/server/maintenance-plans";

type MachineMaintenancePlansCardProps = {
  machine: MaintenanceMachineOption;
  isArchived: boolean;
  canManage: boolean;
  plans: MaintenancePlanListItem[];
};

export function MachineMaintenancePlansCard({
  machine,
  isArchived,
  canManage,
  plans,
}: MachineMaintenancePlansCardProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [completingPlan, setCompletingPlan] = useState<MaintenancePlanListItem | null>(
    null
  );

  return (
    <Card id="periyodik-bakim" className="scroll-mt-24">
      <CardHeader className="border-b border-border">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <CalendarClock aria-hidden="true" className="size-5" />
              <CardTitle>Periyodik Bakım Planları</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Bu makineye tanımlı düzenli bakım planları, son bakım ve sonraki bakım
              tarihleri.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/panel/bakim?makine=${encodeURIComponent(machine.id)}`}>
                {canManage ? "Tümünü Yönet" : "Tümünü Gör"}
              </Link>
            </Button>
            {canManage && !isArchived ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateOpen(true)}
              >
                <Plus aria-hidden="true" className="size-4" />
                <span>Plan Ekle</span>
              </Button>
            ) : null}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {plans.length === 0 ? (
          <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-border bg-surface-muted/40 p-4 sm:flex-row sm:items-center">
            <p className="text-sm text-foreground-muted">
              Bu makine için henüz periyodik bakım planı tanımlanmadı.
            </p>
            {canManage && !isArchived ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCreateOpen(true)}
              >
                <Plus aria-hidden="true" className="size-4" />
                <span>İlk Planı Oluştur</span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <MaintenancePlanDueBadge
                      status={plan.dueStatus}
                      daysUntilDue={plan.daysUntilDue}
                      overdueDays={plan.overdueDays}
                    />
                    <span className="text-xs font-medium text-foreground-muted">
                      {formatMaintenancePeriodTr(plan.intervalDays)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">{plan.title}</p>
                  <p className="text-xs text-foreground-muted">
                    Son bakım:{" "}
                    <span className="font-mono text-foreground">
                      {plan.lastCompletedAt
                        ? formatDateTr(plan.lastCompletedAt)
                        : "Henüz yapılmadı"}
                    </span>{" "}
                    · Sonraki bakım:{" "}
                    <span className="font-mono font-semibold text-foreground">
                      {formatDateTr(plan.nextDueAt)}
                    </span>
                  </p>
                </div>

                {canManage && plan.isActive && !isArchived ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setCompletingPlan(plan)}
                    className="shrink-0"
                  >
                    <CheckCircle2 aria-hidden="true" className="size-4" />
                    <span>Bakımı Tamamla</span>
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {createOpen ? (
        <MaintenancePlanFormDialog
          key={`machine-plan-${machine.id}`}
          open={createOpen}
          onOpenChange={setCreateOpen}
          machines={[machine]}
          defaultMachineId={machine.id}
        />
      ) : null}

      {completingPlan ? (
        <CompleteMaintenanceDialog
          key={`machine-complete-${completingPlan.id}`}
          open={Boolean(completingPlan)}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) setCompletingPlan(null);
          }}
          plan={completingPlan}
        />
      ) : null}
    </Card>
  );
}
