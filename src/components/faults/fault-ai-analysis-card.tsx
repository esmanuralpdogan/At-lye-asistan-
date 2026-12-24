"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  CircleAlert,
  Clock,
  Info,
  ListChecks,
  Loader2,
  RefreshCw,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { AiConfidenceLevel } from "@/generated/prisma/enums";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AiConfidenceBadge,
  FaultPriorityBadge,
} from "@/components/ui/status-badges";
import { FAULT_CATEGORY_LABELS } from "@/lib/domain-labels";
import { formatDateTimeTr } from "@/lib/format";
import type { FaultAiAnalysisStateResponse } from "@/server/ai-analysis";

type FaultAiAnalysisCardProps = {
  faultId: string;
  initialState: FaultAiAnalysisStateResponse;
};

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ATTEMPTS = 24; // ~60 saniye

export function FaultAiAnalysisCard({
  faultId,
  initialState,
}: FaultAiAnalysisCardProps) {
  const [data, setData] = useState<FaultAiAnalysisStateResponse>(initialState);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isCheckingManually, setIsCheckingManually] = useState(false);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const pollCountRef = useRef(0);

  const fetchLatestState = useCallback(
    async (signal?: AbortSignal): Promise<FaultAiAnalysisStateResponse | null> => {
      const response = await fetch(`/api/faults/${encodeURIComponent(faultId)}/ai-analysis`, {
        method: "GET",
        cache: "no-store",
        signal,
      });
      if (!response.ok) {
        return null;
      }
      const payload = (await response.json()) as FaultAiAnalysisStateResponse;
      return payload;
    },
    [faultId]
  );

  // Arka planda analiz devam ediyorsa durum güncellenene kadar kısa aralıkla sorgula
  useEffect(() => {
    if (data.state !== "analyzing") {
      pollCountRef.current = 0;
      return;
    }

    const controller = new AbortController();
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    async function poll() {
      if (!active) {
        return;
      }

      if (pollCountRef.current >= MAX_POLL_ATTEMPTS) {
        setPollTimedOut(true);
        return;
      }

      pollCountRef.current += 1;

      try {
        const latest = await fetchLatestState(controller.signal);
        if (!active) {
          return;
        }
        if (latest) {
          setData(latest);
          if (latest.state === "completed") {
            setPollTimedOut(false);
            toast.success("Yapay zekâ arıza analizi tamamlandı.");
            return;
          }
          if (latest.state !== "analyzing") {
            setPollTimedOut(false);
            return;
          }
        }
      } catch {
        if (!active) {
          return;
        }
      }

      if (active) {
        timerId = setTimeout(poll, POLL_INTERVAL_MS);
      }
    }

    timerId = setTimeout(poll, POLL_INTERVAL_MS);

    return () => {
      active = false;
      controller.abort();
      if (timerId) {
        clearTimeout(timerId);
      }
    };
  }, [data.state, fetchLatestState]);

  async function handleManualRefresh() {
    if (isCheckingManually) {
      return;
    }
    setIsCheckingManually(true);
    try {
      const latest = await fetchLatestState();
      if (latest) {
        setData(latest);
        if (latest.state === "analyzing") {
          pollCountRef.current = 0;
          setPollTimedOut(false);
        }
      }
    } catch {
      toast.error("Analiz durumu alınamadı. Bağlantınızı kontrol edip tekrar deneyin.");
    } finally {
      setIsCheckingManually(false);
    }
  }

  async function handleTriggerAnalysis() {
    if (isTriggering || data.state === "completed" || data.state === "analyzing") {
      return;
    }

    setIsTriggering(true);
    setPollTimedOut(false);
    pollCountRef.current = 0;

    try {
      const response = await fetch(`/api/faults/${encodeURIComponent(faultId)}/ai-analysis`, {
        method: "POST",
        cache: "no-store",
      });

      const payload = (await response.json().catch(() => null)) as
        | (Partial<FaultAiAnalysisStateResponse> & { error?: string })
        | null;

      if (payload && payload.state) {
        setData((prev) => ({
          state: payload.state ?? prev.state,
          analysis: payload.analysis ?? null,
          errorMessage: payload.errorMessage ?? payload.error ?? null,
          quota: payload.quota ?? prev.quota,
          isConfigured: payload.isConfigured ?? prev.isConfigured,
        }));
      } else if (!response.ok) {
        setData((prev) => ({
          ...prev,
          state: response.status === 429 ? "rate_limited" : "failed",
          errorMessage:
            payload?.error ??
            "Yapay zekâ analizi başlatılamadı. Lütfen biraz sonra tekrar deneyin.",
          quota: payload?.quota ?? prev.quota,
        }));
      }

      if (response.status === 202) {
        toast.info("Yapay zekâ analizi arka planda başlatıldı.");
      } else if (response.status === 200 && payload?.state === "completed") {
        toast.success("Kayıtlı yapay zekâ analizi yüklendi.");
      }
    } catch {
      setData((prev) => ({
        ...prev,
        state: "failed",
        errorMessage:
          "Sunucuya bağlanılamadı. Arıza kaydınız güvende; bağlantınızı kontrol edip tekrar deneyin.",
      }));
    } finally {
      setIsTriggering(false);
    }
  }

  const analysis = data.analysis;

  return (
    <Card className="border-primary/25">
      <CardHeader className="border-b border-border">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-primary">
              <Sparkles aria-hidden="true" className="size-5 shrink-0" />
              <CardTitle>Yapay Zekâ Arıza Analizi</CardTitle>
              {analysis ? <AiConfidenceBadge level={analysis.confidenceLevel} /> : null}
            </div>
            <CardDescription>
              Makine bilgileri, arıza açıklaması, fotoğraf ve son 5 arıza geçmişi birlikte
              değerlendirilir.
            </CardDescription>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-xs text-foreground-muted">
            <Badge variant="neutral">
              <Bot aria-hidden="true" />
              <span>
                Günlük hak: {data.quota.remaining} / {data.quota.limit}
              </span>
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* Zorunlu şeffaflık ibaresi */}
        <div
          role="note"
          className="flex items-start gap-3 rounded-lg border border-status-info/35 bg-status-info/10 p-3.5 text-sm text-foreground"
        >
          <Info
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-status-info"
          />
          <div className="space-y-0.5">
            <p className="font-semibold text-foreground">
              Yapay zekâ önerisidir, teknisyen onaylamalıdır.
            </p>
            <p className="text-xs leading-5 text-foreground-muted">
              Bu değerlendirme ön teşhis desteği sunar; makineye müdahale etmeden önce yetkili
              teknisyen tarafından sahada doğrulanmalıdır.
            </p>
          </div>
        </div>

        {/* Durum 1: Analiz ediliyor */}
        {data.state === "analyzing" ? (
          <div
            role="status"
            aria-live="polite"
            className="space-y-4 rounded-xl border border-border bg-surface-muted/50 p-4 sm:p-5"
          >
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <Loader2
                  aria-hidden="true"
                  className="size-5 motion-safe:animate-spin"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-base font-semibold text-foreground">
                  Yapay zekâ arızayı analiz ediyor...
                </p>
                <p className="text-sm leading-6 text-foreground-muted">
                  Analiz arka planda çalışıyor; sayfa kilitlenmeden tamamlandığında sonuç otomatik
                  olarak burada görünecektir.
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1" aria-hidden="true">
              <Skeleton className="h-5 w-2/3 rounded-md" />
              <Skeleton className="h-4 w-full rounded-md" />
              <Skeleton className="h-4 w-5/6 rounded-md" />
              <Skeleton className="h-20 w-full rounded-lg" />
            </div>

            {pollTimedOut ? (
              <div className="flex flex-col gap-2.5 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-foreground-muted">
                  Analiz beklenenden uzun sürüyor. Durumu manuel olarak kontrol edebilirsiniz.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleManualRefresh}
                  disabled={isCheckingManually}
                  className="w-full sm:w-auto"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={
                      isCheckingManually ? "size-4 motion-safe:animate-spin" : "size-4"
                    }
                  />
                  <span>Durumu Kontrol Et</span>
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Durum 2: Tamamlanmış analiz sonucu */}
        {data.state === "completed" && analysis ? (
          <div className="space-y-5">
            {/* Önerilen kategori, aciliyet, güven ve onay durumu */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-surface-muted/50 p-3.5">
                <p className="text-xs font-medium text-foreground-muted">Önerilen Kategori</p>
                <div className="mt-2">
                  <Badge variant="secondary">
                    <Tag aria-hidden="true" />
                    <span>{FAULT_CATEGORY_LABELS[analysis.suggestedCategory]}</span>
                  </Badge>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface-muted/50 p-3.5">
                <p className="text-xs font-medium text-foreground-muted">Önerilen Aciliyet</p>
                <div className="mt-2">
                  <FaultPriorityBadge priority={analysis.suggestedPriority} />
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface-muted/50 p-3.5">
                <p className="text-xs font-medium text-foreground-muted">Güven Seviyesi</p>
                <div className="mt-2">
                  <AiConfidenceBadge level={analysis.confidenceLevel} />
                </div>
              </div>
            </div>

            {/* Düşük güven belirsizlik uyarısı */}
            {analysis.confidenceLevel === AiConfidenceLevel.LOW ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-lg border border-status-warning/40 bg-status-warning/10 p-3.5 text-sm text-foreground"
              >
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-status-warning"
                />
                <p className="leading-6">
                  <strong className="font-semibold">Düşük güven uyarısı:</strong> Mevcut açıklama
                  veya görseller kesin teşhis için sınırlı. Müdahale öncesi yerinde fiziksel kontrol
                  ve ölçüm yapılması önerilir.
                </p>
              </div>
            ) : null}

            {/* Güvenlik uyarıları (en görünür alan, renk + ikon) */}
            {analysis.safetyWarnings.length > 0 ? (
              <section
                role="alert"
                aria-labelledby="ai-safety-warnings-heading"
                className="rounded-xl border border-status-danger/40 bg-status-danger/10 p-4"
              >
                <div className="flex items-center gap-2 text-status-danger">
                  <ShieldAlert aria-hidden="true" className="size-5 shrink-0" />
                  <h3
                    id="ai-safety-warnings-heading"
                    className="text-base font-semibold"
                  >
                    Güvenlik Uyarıları
                  </h3>
                </div>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-foreground">
                  {analysis.safetyWarnings.map((warning, index) => (
                    <li key={`${index}-${warning.slice(0, 24)}`} className="flex items-start gap-2.5">
                      <AlertTriangle
                        aria-hidden="true"
                        className="mt-1 size-4 shrink-0 text-status-danger"
                      />
                      <span>{warning}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Ön Değerlendirme Özeti */}
            <section aria-labelledby="ai-summary-heading" className="space-y-2">
              <h3
                id="ai-summary-heading"
                className="text-sm font-semibold tracking-wide text-foreground-muted uppercase"
              >
                Ön Değerlendirme Özeti
              </h3>
              <p className="max-w-prose text-base leading-7 text-foreground">
                {analysis.summary}
              </p>
            </section>

            {/* Olası Nedenler */}
            <section aria-labelledby="ai-causes-heading" className="space-y-2.5">
              <div className="flex items-center gap-2 text-foreground">
                <SearchCheck aria-hidden="true" className="size-4 text-primary" />
                <h3 id="ai-causes-heading" className="text-base font-semibold">
                  Olası Nedenler
                </h3>
              </div>
              <ul className="space-y-2 rounded-xl border border-border bg-surface-muted/40 p-4">
                {analysis.probableCauses.map((cause, index) => (
                  <li
                    key={`${index}-${cause.slice(0, 24)}`}
                    className="flex items-start gap-2.5 text-sm leading-6 text-foreground sm:text-base"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 size-2 shrink-0 rounded-full bg-primary"
                    />
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Önerilen Çözüm Adımları (Numaralı Liste) */}
            <section aria-labelledby="ai-steps-heading" className="space-y-2.5">
              <div className="flex items-center gap-2 text-foreground">
                <ListChecks aria-hidden="true" className="size-4 text-primary" />
                <h3 id="ai-steps-heading" className="text-base font-semibold">
                  Önerilen Kontrol ve Çözüm Adımları
                </h3>
              </div>
              <ol className="space-y-3">
                {analysis.suggestedSteps.map((step, index) => (
                  <li
                    key={`${index}-${step.slice(0, 24)}`}
                    className="flex items-start gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-2xs"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/12 font-mono text-xs font-bold text-primary"
                    >
                      {index + 1}
                    </span>
                    <span className="pt-0.5 text-sm leading-6 text-foreground sm:text-base">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Onay durumu ve analiz meta bilgisi */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-foreground-muted">
              <div className="flex flex-wrap items-center gap-2">
                {analysis.approvedByTechnician ? (
                  <Badge variant="success">
                    <CheckCircle2 aria-hidden="true" />
                    <span>
                      Teknisyen onayladı
                      {analysis.approvedByName ? `: ${analysis.approvedByName}` : ""}
                    </span>
                  </Badge>
                ) : (
                  <Badge variant="warning">
                    <Clock aria-hidden="true" />
                    <span>Teknisyen onayı bekliyor</span>
                  </Badge>
                )}
              </div>
              <span className="font-mono">
                Analiz zamanı: {formatDateTimeTr(analysis.createdAt)}
              </span>
            </div>
          </div>
        ) : null}

        {/* Durum 3: Günlük limit doldu */}
        {data.state === "rate_limited" ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-status-warning/40 bg-status-warning/10 p-4"
          >
            <div className="flex items-start gap-3">
              <Clock
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-status-warning"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Günlük yapay zekâ analiz limitine ulaşıldı
                </p>
                <p className="text-sm leading-6 text-foreground-muted">
                  {data.errorMessage ??
                    `Günlük analiz limitinize (${data.quota.limit}/${data.quota.limit}) ulaştınız. Arıza kaydınız güvende; yarın tekrar analiz yapabilirsiniz.`}
                </p>
              </div>
            </div>
            <Button type="button" variant="outline" disabled className="w-full sm:w-auto">
              <Clock aria-hidden="true" className="size-4" />
              <span>Günlük Limit Doldu ({data.quota.used}/{data.quota.limit})</span>
            </Button>
          </div>
        ) : null}

        {/* Durum 4: Hata durumu (arıza kaydı kaybolmaz, tekrar denenebilir) */}
        {data.state === "failed" ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-status-danger/35 bg-status-danger/10 p-4"
          >
            <div className="flex items-start gap-3">
              <CircleAlert
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-status-danger"
              />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Yapay zekâ analizi tamamlanamadı
                </p>
                <p className="text-sm leading-6 text-foreground-muted">
                  {data.errorMessage ??
                    "Analiz sırasında geçici bir sorun oluştu. Arıza kaydınız güvende; aşağıdan tekrar deneyebilirsiniz."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                onClick={handleTriggerAnalysis}
                disabled={isTriggering || data.quota.remaining <= 0}
                className="w-full sm:w-auto"
              >
                {isTriggering ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                    <span>Başlatılıyor...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw aria-hidden="true" className="size-4" />
                    <span>Tekrar Analiz Et</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : null}

        {/* Durum 5: Henüz analiz yapılmamış (boş durum) */}
        {data.state === "idle" ? (
          <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-border bg-surface-muted/40 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                Bu arıza için henüz yapay zekâ analizi oluşturulmadı
              </p>
              <p className="text-sm leading-6 text-foreground-muted">
                {data.isConfigured
                  ? "Makine geçmişi, açıklama ve fotoğrafları değerlendirerek olası nedenleri ve çözüm adımlarını önerebilirsiniz."
                  : "Yapay zekâ servisi yönetici tarafından etkinleştirildiğinde bu arıza için ön teşhis çalıştırabilirsiniz."}
              </p>
            </div>

            <Button
              type="button"
              onClick={handleTriggerAnalysis}
              disabled={isTriggering || data.quota.remaining <= 0}
              className="w-full shrink-0 sm:w-auto"
            >
              {isTriggering ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                  <span>Başlatılıyor...</span>
                </>
              ) : (
                <>
                  <Sparkles aria-hidden="true" className="size-4" />
                  <span>Yapay Zekâ ile Analiz Et</span>
                </>
              )}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
