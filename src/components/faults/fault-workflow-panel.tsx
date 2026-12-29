"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Tag,
  UserCheck,
  Users,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { FaultCategory, FaultStatus, UserRole } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  FAULT_CATEGORY_LABELS,
  FAULT_STATUS_LABELS,
  USER_ROLE_LABELS,
} from "@/lib/domain-labels";
import {
  getAllowedNextStatuses,
  getTransitionActionLabel,
} from "@/lib/fault-workflow";
import { FAULT_CATEGORY_LIST } from "@/lib/validation/machine-history";
import {
  assignFaultTechnicianAction,
  updateFaultCategoryAction,
  updateFaultStatusAction,
} from "@/server/actions/faults";
import type { AssignableTechnicianOption } from "@/server/faults";

type FaultWorkflowPanelProps = {
  faultId: string;
  currentStatus: FaultStatus;
  currentCategory: FaultCategory;
  assignedTo: { id: string; fullName: string } | null;
  hasMaintenanceLogs: boolean;
  currentUserId: string;
  currentUserRole: UserRole;
  technicians: AssignableTechnicianOption[];
};

function renderForwardActionIcon(targetStatus: FaultStatus) {
  switch (targetStatus) {
    case FaultStatus.INVESTIGATING:
      return <Search aria-hidden="true" className="size-4" />;
    case FaultStatus.IN_PROGRESS:
      return <Wrench aria-hidden="true" className="size-4" />;
    case FaultStatus.RESOLVED:
      return <CheckCircle2 aria-hidden="true" className="size-4" />;
    case FaultStatus.CLOSED:
      return <Archive aria-hidden="true" className="size-4" />;
    default:
      return <ArrowRight aria-hidden="true" className="size-4" />;
  }
}

export function FaultWorkflowPanel({
  faultId,
  currentStatus,
  currentCategory,
  assignedTo,
  hasMaintenanceLogs,
  currentUserId,
  currentUserRole,
  technicians,
}: FaultWorkflowPanelProps) {
  const router = useRouter();
  const [draftAssigneeId, setDraftAssigneeId] = useState<string | null>(null);
  const selectedAssigneeId = draftAssigneeId ?? assignedTo?.id ?? "";
  const setSelectedAssigneeId = (value: string) => setDraftAssigneeId(value);
  const [draftCategory, setDraftCategory] = useState<FaultCategory | null>(null);
  const selectedCategory = draftCategory ?? currentCategory;
  const [statusNote, setStatusNote] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCloseDialogOpen, setIsCloseDialogOpen] = useState(false);
  const [isAssignPending, startAssignTransition] = useTransition();
  const [isCategoryPending, startCategoryTransition] = useTransition();
  const [isStatusPending, startStatusTransition] = useTransition();

  const isClosed = currentStatus === FaultStatus.CLOSED;
  const isAdmin = currentUserRole === UserRole.ADMIN;
  const isAssignedToMe = assignedTo?.id === currentUserId;
  const isAssignedToOther = Boolean(assignedTo && assignedTo.id !== currentUserId);
  const canUnassign = isAdmin || isAssignedToMe;

  const allowedNextStatuses = getAllowedNextStatuses(currentStatus);
  const primaryNextStatus = allowedNextStatuses[0] ?? null;
  const secondaryNextStatus = allowedNextStatuses[1] ?? null;

  function handleSaveAssignment(nextAssigneeId: string | null) {
    setErrorMessage(null);
    startAssignTransition(async () => {
      try {
        const result = await assignFaultTechnicianAction({
          faultId,
          assigneeId: nextAssigneeId,
        });

        if (result.status === "error") {
          setErrorMessage(result.message);
          toast.error(result.message);
          return;
        }

        setDraftAssigneeId(null);
        toast.success(result.message);
        router.refresh();
      } catch {
        const msg = "Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    });
  }

  function handleSaveCategory(nextCategory: FaultCategory) {
    setErrorMessage(null);
    startCategoryTransition(async () => {
      try {
        const result = await updateFaultCategoryAction({
          faultId,
          category: nextCategory,
        });

        if (result.status === "error") {
          setErrorMessage(result.message);
          toast.error(result.message);
          return;
        }

        setDraftCategory(null);
        toast.success(result.message);
        router.refresh();
      } catch {
        const msg = "Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    });
  }

  function executeStatusTransition(targetStatus: FaultStatus) {
    setErrorMessage(null);
    startStatusTransition(async () => {
      try {
        const result = await updateFaultStatusAction({
          faultId,
          targetStatus,
          note: statusNote.trim() || undefined,
        });

        if (result.status === "error") {
          setErrorMessage(result.message);
          toast.error(result.message);
          return;
        }

        setStatusNote("");
        setDraftAssigneeId(null);
        setIsCloseDialogOpen(false);
        toast.success(result.message);
        router.refresh();
      } catch {
        const msg = "Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.";
        setErrorMessage(msg);
        toast.error(msg);
      }
    });
  }

  function handlePrimaryStatusClick(targetStatus: FaultStatus) {
    if (targetStatus === FaultStatus.RESOLVED && !hasMaintenanceLogs) {
      const section = document.getElementById("cozum-kaydi-bolumu");
      if (section) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      const summaryInput = document.getElementById("resolution-summary");
      if (summaryInput instanceof HTMLElement) {
        summaryInput.focus({ preventScroll: true });
      }
      toast.info(
        "Çözüldü olarak işaretlemek için yapılan işlem ve işçilik süresini çözüm formundan kaydedin."
      );
      return;
    }

    if (targetStatus === FaultStatus.CLOSED) {
      setIsCloseDialogOpen(true);
      return;
    }

    executeStatusTransition(targetStatus);
  }

  return (
    <Card className="border-primary/25">
      <CardHeader className="border-b border-border">
        <div className="flex items-center gap-2 text-primary">
          <Wrench aria-hidden="true" className="size-5" />
          <CardTitle>Teknisyen İş Akışı</CardTitle>
        </div>
        <CardDescription>
          Arızayı teknisyene atayın ve durumunu aşama aşama ilerletin.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {errorMessage ? <FormAlert variant="error" message={errorMessage} /> : null}

        {/* 1. Teknisyen Atama */}
        <section aria-labelledby="fault-assignment-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="fault-assignment-heading"
              className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
            >
              <Users aria-hidden="true" className="size-4 text-primary" />
              <span>Teknisyen Ataması</span>
            </h3>
            {isAssignedToMe ? (
              <span className="text-xs font-semibold text-status-success">
                Üzerinizde
              </span>
            ) : null}
          </div>

          {!isClosed && !isAssignedToMe && (isAdmin || !isAssignedToOther) ? (
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => handleSaveAssignment(currentUserId)}
              disabled={isAssignPending || isStatusPending}
              className="w-full"
            >
              {isAssignPending ? (
                <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
              ) : (
                <UserCheck aria-hidden="true" className="size-4" />
              )}
              <span>İşi Üzerime Al</span>
            </Button>
          ) : null}

          {isAdmin ? (
            <div className="space-y-2">
              <label
                htmlFor="fault-assignee-select"
                className="block text-xs font-medium text-foreground-muted"
              >
                Sorumlu Teknisyen (Yönetici Ataması)
              </label>
              <select
                id="fault-assignee-select"
                value={selectedAssigneeId}
                onChange={(event) => setSelectedAssigneeId(event.target.value)}
                disabled={isClosed || isAssignPending || isStatusPending}
                className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
              >
                <option value="" disabled={!canUnassign && assignedTo !== null}>
                  Atanmadı (Havuz)
                </option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.fullName} ({USER_ROLE_LABELS[tech.role]})
                  </option>
                ))}
              </select>

              {!isClosed ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    handleSaveAssignment(selectedAssigneeId ? selectedAssigneeId : null)
                  }
                  disabled={
                    isAssignPending ||
                    isStatusPending ||
                    selectedAssigneeId === (assignedTo?.id ?? "")
                  }
                  className="w-full"
                >
                  {isAssignPending ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                      <span>Kaydediliyor...</span>
                    </>
                  ) : (
                    <span>Atamayı Güncelle</span>
                  )}
                </Button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="rounded-lg border border-border bg-surface-muted/60 px-3 py-2.5 text-sm text-foreground">
                {assignedTo ? (
                  <>
                    Sorumlu: <strong>{assignedTo.fullName}</strong>
                    {isAssignedToOther ? (
                      <span className="mt-1 block text-xs text-foreground-muted">
                        Başka bir teknisyenin atamasını yalnızca yönetici değiştirebilir.
                      </span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-foreground-muted">
                    Henüz teknisyen atanmadı (havuzda bekliyor).
                  </span>
                )}
              </p>

              {!isClosed && isAssignedToMe ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSaveAssignment(null)}
                  disabled={isAssignPending || isStatusPending}
                  className="w-full"
                >
                  {isAssignPending ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                      <span>Güncelleniyor...</span>
                    </>
                  ) : (
                    <span>Atamayı Bırak (Havuza İade Et)</span>
                  )}
                </Button>
              ) : null}
            </div>
          )}
        </section>

        {/* 2. Arıza Kategorisi (Tekrar Eden Arıza ve Raporlama İçin) */}
        <section
          aria-labelledby="fault-category-heading"
          className="space-y-2.5 border-t border-border pt-4"
        >
          <h3
            id="fault-category-heading"
            className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
          >
            <Tag aria-hidden="true" className="size-4 text-primary" />
            <span>Arıza Kategorisi</span>
          </h3>

          <div className="space-y-2">
            <label
              htmlFor="fault-category-select"
              className="block text-xs font-medium text-foreground-muted"
            >
              Sınıflandırma (tekrarlayan arıza ve maliyet raporu için)
            </label>
            <select
              id="fault-category-select"
              value={selectedCategory}
              onChange={(event) => setDraftCategory(event.target.value as FaultCategory)}
              disabled={isClosed || isCategoryPending || isStatusPending}
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {FAULT_CATEGORY_LIST.map((category) => (
                <option key={category} value={category}>
                  {FAULT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </select>

            {!isClosed ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSaveCategory(selectedCategory)}
                disabled={
                  isCategoryPending ||
                  isStatusPending ||
                  selectedCategory === currentCategory
                }
                className="w-full"
              >
                {isCategoryPending ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                    <span>Kaydediliyor...</span>
                  </>
                ) : (
                  <span>Kategoriyi Güncelle</span>
                )}
              </Button>
            ) : null}
          </div>
        </section>

        {/* 3. Durum Geçiş Kontrolleri */}
        <section
          aria-labelledby="fault-transition-heading"
          className="space-y-3 border-t border-border pt-4"
        >
          <h3
            id="fault-transition-heading"
            className="text-sm font-semibold text-foreground"
          >
            Durum Güncelleme
          </h3>

          {isClosed ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted/70 p-3.5 text-sm text-foreground-muted">
              <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p className="leading-5">
                Bu arıza <strong className="text-foreground">Kapalı</strong> durumundadır.
                Kapatılmış arızaların durumu değiştirilemez.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="fault-status-note"
                  className="block text-xs font-medium text-foreground-muted"
                >
                  Durum Notu (İsteğe bağlı)
                </label>
                <Input
                  id="fault-status-note"
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                  maxLength={500}
                  disabled={isStatusPending}
                  placeholder="Örn. İlk kontrole başlandı, parça temin edildi..."
                />
              </div>

              {primaryNextStatus ? (
                <Button
                  type="button"
                  size="lg"
                  variant={
                    primaryNextStatus === FaultStatus.CLOSED ? "secondary" : "default"
                  }
                  onClick={() => handlePrimaryStatusClick(primaryNextStatus)}
                  disabled={isStatusPending || isAssignPending}
                  className="w-full"
                >
                  {isStatusPending ? (
                    <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                  ) : (
                    renderForwardActionIcon(primaryNextStatus)
                  )}
                  <span>
                    {primaryNextStatus === FaultStatus.RESOLVED && !hasMaintenanceLogs
                      ? "Çözüm Formuyla Çözüldü İşaretle"
                      : getTransitionActionLabel(currentStatus, primaryNextStatus)}
                  </span>
                </Button>
              ) : null}

              {secondaryNextStatus ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => executeStatusTransition(secondaryNextStatus)}
                  disabled={isStatusPending || isAssignPending}
                  className="w-full"
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  <span>
                    {getTransitionActionLabel(currentStatus, secondaryNextStatus)}
                  </span>
                </Button>
              ) : null}

              <p className="text-xs leading-5 text-foreground-muted">
                Mevcut durum:{" "}
                <strong className="text-foreground">
                  {FAULT_STATUS_LABELS[currentStatus]}
                </strong>
                . Her durum değişikliği kullanıcı adınız ve saat bilgisiyle kayıt altına
                alınır.
              </p>
            </div>
          )}
        </section>
      </CardContent>

      {/* Kapatma Onay Penceresi */}
      <Dialog open={isCloseDialogOpen} onOpenChange={setIsCloseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Arızayı kapatmak istediğinize emin misiniz?</DialogTitle>
            <DialogDescription>
              Arıza <strong>Kapalı</strong> durumuna alındığında iş akışı tamamlanır ve durum
              tekrar değiştirilemez. Çözüm kaydı ile duruş süresi geçmişte saklanmaya devam
              eder.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCloseDialogOpen(false)}
              disabled={isStatusPending}
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              onClick={() => executeStatusTransition(FaultStatus.CLOSED)}
              disabled={isStatusPending}
            >
              {isStatusPending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                  <span>Kapatılıyor...</span>
                </>
              ) : (
                <>
                  <Archive aria-hidden="true" className="size-4" />
                  <span>Evet, Arızayı Kapat</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
