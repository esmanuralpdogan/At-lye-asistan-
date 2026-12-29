"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Package,
  Timer,
  User,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { FaultStatus } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { MAINTENANCE_TYPE_LABELS } from "@/lib/domain-labels";
import { calculateDowntimeMinutes } from "@/lib/fault-workflow";
import { formatDateTimeTr, formatDurationMinutesTr } from "@/lib/format";
import {
  saveFaultResolutionAction,
  type FaultResolutionActionState,
} from "@/server/actions/faults";
import type { SerializedFaultMaintenanceLog } from "@/server/faults";

type FaultResolutionSectionProps = {
  faultId: string;
  currentStatus: FaultStatus;
  startedAtIso: string;
  totalLaborMinutes: number;
  maintenanceLogs: SerializedFaultMaintenanceLog[];
  canEdit: boolean;
};

type ResolutionDraft = {
  summary: string;
  details: string;
  replacedParts: string;
  laborMinutes: string;
  resolvedAt: string;
};

const QUICK_LABOR_PRESETS = [15, 30, 45, 60, 90, 120] as const;

const INITIAL_ACTION_STATE: FaultResolutionActionState = {
  status: "idle",
};

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDraftKey(faultId: string): string {
  return `atolye:fault-resolution-draft:${faultId}`;
}

function readStoredDraft(faultId: string): ResolutionDraft | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(getDraftKey(faultId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ResolutionDraft>;
    const summary = typeof parsed.summary === "string" ? parsed.summary : "";
    const details = typeof parsed.details === "string" ? parsed.details : "";
    const replacedParts =
      typeof parsed.replacedParts === "string" ? parsed.replacedParts : "";
    if (!summary.trim() && !details.trim() && !replacedParts.trim()) {
      return null;
    }
    return {
      summary,
      details,
      replacedParts,
      laborMinutes:
        typeof parsed.laborMinutes === "string" && parsed.laborMinutes.length > 0
          ? parsed.laborMinutes
          : "30",
      resolvedAt: typeof parsed.resolvedAt === "string" ? parsed.resolvedAt : "",
    };
  } catch {
    return null;
  }
}

export function FaultResolutionSection({
  faultId,
  currentStatus,
  startedAtIso,
  totalLaborMinutes,
  maintenanceLogs,
  canEdit,
}: FaultResolutionSectionProps) {
  const router = useRouter();
  const canResolveNow = currentStatus === FaultStatus.IN_PROGRESS;
  const isClosed = currentStatus === FaultStatus.CLOSED;

  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [replacedParts, setReplacedParts] = useState("");
  const [laborMinutes, setLaborMinutes] = useState("30");
  const [resolvedAt, setResolvedAt] = useState("");
  const [resolveOverride, setResolveOverride] = useState<boolean | null>(null);
  const [hasSavedDraftPrompt, setHasSavedDraftPrompt] = useState(false);
  const [actionState, setActionState] =
    useState<FaultResolutionActionState>(INITIAL_ACTION_STATE);
  const [isPending, startTransition] = useTransition();

  const markAsResolved = canResolveNow ? (resolveOverride ?? true) : false;

  // Yarım kalan taslak varsa güvenli geri yükleme önerisi kontrolü (hydration-safe)
  useEffect(() => {
    if (!canEdit || isClosed) {
      return;
    }
    const timer = window.setTimeout(() => {
      const existing = readStoredDraft(faultId);
      if (existing) {
        setHasSavedDraftPrompt(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [canEdit, faultId, isClosed]);

  // Form girdilerini taslak olarak yerel depolamada koru
  useEffect(() => {
    if (!canEdit || isClosed) {
      return;
    }
    try {
      const hasContent =
        summary.trim().length > 0 ||
        details.trim().length > 0 ||
        replacedParts.trim().length > 0;
      if (hasContent) {
        const draft: ResolutionDraft = {
          summary,
          details,
          replacedParts,
          laborMinutes,
          resolvedAt,
        };
        window.localStorage.setItem(getDraftKey(faultId), JSON.stringify(draft));
      }
    } catch {
      // Depolama kotası dolmuşsa formu engelleme
    }
  }, [canEdit, details, faultId, isClosed, laborMinutes, replacedParts, resolvedAt, summary]);

  function handleRestoreDraft() {
    const existing = readStoredDraft(faultId);
    if (existing) {
      setSummary(existing.summary);
      setDetails(existing.details);
      setReplacedParts(existing.replacedParts);
      setLaborMinutes(existing.laborMinutes);
      setResolvedAt(existing.resolvedAt);
      toast.info("Yarım kalan çözüm kaydı taslağı geri yüklendi.");
    }
    setHasSavedDraftPrompt(false);
  }

  function handleDiscardDraft() {
    try {
      window.localStorage.removeItem(getDraftKey(faultId));
    } catch {
      // yoksay
    }
    setHasSavedDraftPrompt(false);
  }

  // Seçilen bitiş zamanına göre canlı duruş süresi önizlemesi
  const previewDowntime = useMemo(() => {
    const start = new Date(startedAtIso);
    if (Number.isNaN(start.getTime())) {
      return { valid: true, label: "Kaydederken otomatik hesaplanır" };
    }
    if (!resolvedAt.trim()) {
      return { valid: true, label: "Kaydetme anına göre otomatik hesaplanır" };
    }
    const end = new Date(resolvedAt);
    if (Number.isNaN(end.getTime())) {
      return { valid: false, label: "Geçersiz tarih" };
    }
    if (end.getTime() < start.getTime()) {
      return {
        valid: false,
        label: "Bitiş zamanı başlangıçtan önce olamaz",
      };
    }
    const minutes = calculateDowntimeMinutes(start, end);
    return {
      valid: true,
      label: formatDurationMinutesTr(minutes),
    };
  }, [resolvedAt, startedAtIso]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) {
      return;
    }

    const formData = new FormData();
    formData.set("summary", summary);
    formData.set("details", details);
    formData.set("replacedParts", replacedParts);
    formData.set("laborMinutes", laborMinutes);
    const trimmedResolvedAt = resolvedAt.trim();
    if (trimmedResolvedAt) {
      const parsedLocal = new Date(trimmedResolvedAt);
      formData.set(
        "resolvedAt",
        Number.isNaN(parsedLocal.getTime()) ? trimmedResolvedAt : parsedLocal.toISOString()
      );
    } else {
      formData.set("resolvedAt", "");
    }
    formData.set("markAsResolved", markAsResolved ? "true" : "false");

    startTransition(async () => {
      try {
        const result = await saveFaultResolutionAction(
          faultId,
          INITIAL_ACTION_STATE,
          formData
        );
        setActionState(result);

        if (result.status === "success") {
          try {
            window.localStorage.removeItem(getDraftKey(faultId));
          } catch {
            // yoksay
          }
          setSummary("");
          setDetails("");
          setReplacedParts("");
          setLaborMinutes("30");
          setResolvedAt("");
          setResolveOverride(null);
          setHasSavedDraftPrompt(false);
          toast.success(result.message ?? "Çözüm kaydı eklendi.");
          router.refresh();
        } else if (result.status === "error" && result.message) {
          toast.error(result.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Bilgileriniz korundu; internetinizi kontrol edip tekrar deneyin.");
      }
    });
  }

  return (
    <Card id="cozum-kaydi-bolumu" className="scroll-mt-24">
      <CardHeader className="border-b border-border">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-primary">
              <ClipboardCheck aria-hidden="true" className="size-5" />
              <CardTitle>Çözüm ve Müdahale Kayıtları</CardTitle>
            </div>
            <CardDescription>
              Yapılan işlem, kullanılan parçalar ve işçilik süresi kayıt altına alınır.
            </CardDescription>
          </div>

          {totalLaborMinutes > 0 ? (
            <Badge variant="info">
              <Timer aria-hidden="true" />
              <span>Toplam işçilik: {formatDurationMinutesTr(totalLaborMinutes)}</span>
            </Badge>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-5">
        {/* Teknisyen Çözüm Formu */}
        {canEdit && !isClosed ? (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="space-y-4 rounded-xl border border-border bg-surface-muted/40 p-4 sm:p-5"
          >
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">
                {canResolveNow ? "Çözüm Kaydı Ekle" : "Müdahale / Kontrol Kaydı Ekle"}
              </h3>
              <p className="text-xs leading-5 text-foreground-muted">
                {canResolveNow
                  ? "Onarımı tamamladıysanız yapılan işlemi, kullanılan parçaları ve işçilik süresini girerek arızayı Çözüldü durumuna alabilirsiniz."
                  : currentStatus === FaultStatus.OPEN
                    ? "Önce iş akışı panelinden arızayı İncelemeye Alıp Çözüme Başladıktan sonra çözümle kapatabilirsiniz; isterseniz şimdiden ön kontrol kaydı ekleyebilirsiniz."
                    : currentStatus === FaultStatus.INVESTIGATING
                      ? "İnceleme bulgularınızı kaydedebilirsiniz. Çözümü tamamlamak için önce 'Çözüme Başla' adımına geçin."
                      : "Arıza çözüldü durumundadır; ek kontrol veya son ayar kaydı ekleyebilirsiniz."}
              </p>
            </div>

            {hasSavedDraftPrompt ? (
              <div
                role="status"
                className="flex flex-col gap-3 rounded-lg border border-status-info/35 bg-status-info/10 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-xs leading-5 text-foreground">
                  Bu arıza için daha önce kaydedilmemiş bir çözüm taslağı bulundu.
                </p>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleRestoreDraft}
                  >
                    Taslağı Geri Yükle
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={handleDiscardDraft}
                  >
                    Sil
                  </Button>
                </div>
              </div>
            ) : null}

            {actionState.status === "error" && actionState.message ? (
              <FormAlert variant="error" message={actionState.message} />
            ) : null}

            <div className="space-y-1.5">
              <label
                htmlFor="resolution-summary"
                className="block text-sm font-semibold text-foreground"
              >
                Yapılan İşlem <span className="text-status-danger">*</span>
              </label>
              <Input
                id="resolution-summary"
                name="summary"
                required
                minLength={5}
                maxLength={200}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(actionState.fieldErrors?.summary?.length)}
                placeholder="Örn. Soğutma filtresi değiştirildi, pompa debisi normale döndü"
              />
              {actionState.fieldErrors?.summary?.[0] ? (
                <p role="alert" className="text-xs font-medium text-status-danger">
                  {actionState.fieldErrors.summary[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="resolution-parts"
                className="block text-sm font-semibold text-foreground"
              >
                Kullanılan Parça (İsteğe bağlı)
              </label>
              <Input
                id="resolution-parts"
                name="replacedParts"
                maxLength={1000}
                value={replacedParts}
                onChange={(event) => setReplacedParts(event.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(actionState.fieldErrors?.replacedParts?.length)}
                placeholder="Örn. 1 adet hidrolik filtre kartuşu, 2 adet O-ring conta"
              />
              {actionState.fieldErrors?.replacedParts?.[0] ? (
                <p role="alert" className="text-xs font-medium text-status-danger">
                  {actionState.fieldErrors.replacedParts[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="resolution-labor-minutes"
                className="block text-sm font-semibold text-foreground"
              >
                İşçilik Süresi (dakika) <span className="text-status-danger">*</span>
              </label>
              <Input
                id="resolution-labor-minutes"
                name="laborMinutes"
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={10000}
                step={1}
                value={laborMinutes}
                onChange={(event) => setLaborMinutes(event.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(actionState.fieldErrors?.laborMinutes?.length)}
                placeholder="Örn. 45"
              />
              <div className="flex flex-wrap gap-1.5" aria-label="Hızlı işçilik süresi seçimi">
                {QUICK_LABOR_PRESETS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    disabled={isPending}
                    onClick={() => setLaborMinutes(String(minutes))}
                    className={`min-h-11 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      laborMinutes === String(minutes)
                        ? "border-primary bg-primary/12 text-primary"
                        : "border-border bg-surface text-foreground-muted hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    {minutes} dk
                  </button>
                ))}
              </div>
              {actionState.fieldErrors?.laborMinutes?.[0] ? (
                <p role="alert" className="text-xs font-medium text-status-danger">
                  {actionState.fieldErrors.laborMinutes[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="resolution-details"
                className="block text-sm font-semibold text-foreground"
              >
                Teknik Detay / Ölçüm Notu (İsteğe bağlı)
              </label>
              <textarea
                id="resolution-details"
                name="details"
                rows={3}
                maxLength={2000}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(actionState.fieldErrors?.details?.length)}
                placeholder="Yapılan test, ölçüm değeri veya sonraki bakım için notlar..."
                className="flex min-h-24 w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60"
              />
              {actionState.fieldErrors?.details?.[0] ? (
                <p role="alert" className="text-xs font-medium text-status-danger">
                  {actionState.fieldErrors.details[0]}
                </p>
              ) : null}
            </div>

            {/* Çözüm Bitiş Zamanı ve Otomatik Duruş Süresi Önizlemesi */}
            {canResolveNow ? (
              <div className="space-y-3 rounded-xl border border-border bg-surface p-3.5">
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={markAsResolved}
                    onChange={(event) => setResolveOverride(event.target.checked)}
                    disabled={isPending}
                    className="size-5 rounded border-input accent-primary"
                  />
                  <span className="text-sm font-semibold text-foreground">
                    Kaydettiğimde arızayı &quot;Çözüldü&quot; olarak işaretle
                  </span>
                </label>

                {markAsResolved ? (
                  <div className="space-y-2 border-t border-border pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="resolution-ended-at"
                        className="text-xs font-semibold text-foreground"
                      >
                        Çözüm Bitiş Zamanı (Boş bırakılırsa şu an kullanılır)
                      </label>
                      <button
                        type="button"
                        onClick={() => setResolvedAt(toLocalDateTimeInputValue(new Date()))}
                        className="inline-flex min-h-11 items-center rounded-lg px-2.5 text-xs font-semibold text-primary hover:bg-primary/10 hover:underline"
                      >
                        Şu Anı Doldur
                      </button>
                    </div>
                    <Input
                      id="resolution-ended-at"
                      name="resolvedAt"
                      type="datetime-local"
                      value={resolvedAt}
                      onChange={(event) => setResolvedAt(event.target.value)}
                      disabled={isPending}
                      aria-invalid={Boolean(actionState.fieldErrors?.resolvedAt?.length)}
                    />
                    {actionState.fieldErrors?.resolvedAt?.[0] ? (
                      <p role="alert" className="text-xs font-medium text-status-danger">
                        {actionState.fieldErrors.resolvedAt[0]}
                      </p>
                    ) : null}

                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ${
                        previewDowntime.valid
                          ? "border border-status-info/30 bg-status-info/10 text-foreground"
                          : "border border-status-danger/35 bg-status-danger/10 text-status-danger"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                        <span>Otomatik Duruş Süresi:</span>
                      </span>
                      <strong className="font-mono font-semibold">
                        {previewDowntime.label}
                      </strong>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={isPending || (canResolveNow && markAsResolved && !previewDowntime.valid)}
              className="w-full"
            >
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                  <span>Kaydediliyor...</span>
                </>
              ) : canResolveNow && markAsResolved ? (
                <>
                  <CheckCircle2 aria-hidden="true" className="size-5" />
                  <span>Çözümü Kaydet ve Çözüldü İşaretle</span>
                </>
              ) : (
                <>
                  <Wrench aria-hidden="true" className="size-4" />
                  <span>Müdahale Kaydını Ekle</span>
                </>
              )}
            </Button>
          </form>
        ) : null}

        {/* Kayıtlı Çözüm ve Müdahale Geçmişi */}
        <section aria-labelledby="fault-logs-heading" className="space-y-3">
          <h3 id="fault-logs-heading" className="text-sm font-semibold text-foreground">
            Kayıtlı İşlemler ({maintenanceLogs.length})
          </h3>

          {maintenanceLogs.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="Henüz çözüm veya müdahale kaydı yok"
              description={
                canEdit && !isClosed
                  ? "Yukarıdaki formu kullanarak yapılan işlemi, kullanılan parçaları ve işçilik süresini ekleyebilirsiniz."
                  : "Teknisyen müdahale ve çözüm kaydı eklediğinde ayrıntılar burada görüntülenecektir."
              }
            />
          ) : (
            <ol className="space-y-3">
              {maintenanceLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-border bg-surface p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="secondary">
                      <Wrench aria-hidden="true" />
                      <span>{MAINTENANCE_TYPE_LABELS[log.type]}</span>
                    </Badge>
                    <Badge variant="neutral">
                      <Timer aria-hidden="true" />
                      <span>İşçilik: {formatDurationMinutesTr(log.durationMinutes)}</span>
                    </Badge>
                  </div>

                  <p className="mt-2.5 text-base font-semibold text-foreground">
                    {log.summary}
                  </p>

                  {log.details ? (
                    <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-foreground-muted">
                      {log.details}
                    </p>
                  ) : null}

                  {log.replacedParts ? (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-border bg-surface-muted/60 px-3 py-2 text-sm text-foreground">
                      <Package
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-primary"
                      />
                      <div>
                        <span className="text-xs font-semibold text-foreground-muted">
                          Kullanılan Parçalar:{" "}
                        </span>
                        <span>{log.replacedParts}</span>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-2.5 text-xs text-foreground-muted">
                    <span className="inline-flex items-center gap-1">
                      <User aria-hidden="true" className="size-3.5" />
                      <span>{log.performedBy.fullName}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock aria-hidden="true" className="size-3.5" />
                      <span>{formatDateTimeTr(log.performedAt)}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
