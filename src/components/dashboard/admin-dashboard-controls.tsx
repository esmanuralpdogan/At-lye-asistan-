"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  Download,
  Printer,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateTimeTr } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  buildAdminDashboardQueryString,
  DASHBOARD_PRESET_LABELS,
  diffDateKeysInDays,
  formatDateKeyTr,
  MAX_CUSTOM_RANGE_DAYS,
  type DashboardRangePreset,
  type StandardDashboardPreset,
} from "@/lib/validation/admin-dashboard";
import { refreshAdminDashboardAction } from "@/server/actions/admin-dashboard";

type AdminDashboardControlsProps = {
  preset: DashboardRangePreset;
  fromDateKey: string;
  toDateKey: string;
  dayCount: number;
  generatedAt: string;
  csvExportUrl: string;
  validationError: string | null;
};

const STANDARD_PRESETS: readonly StandardDashboardPreset[] = [
  "30g",
  "90g",
  "180g",
  "365g",
];

export function AdminDashboardControls({
  preset,
  fromDateKey,
  toDateKey,
  dayCount,
  generatedAt,
  csvExportUrl,
  validationError,
}: AdminDashboardControlsProps) {
  const router = useRouter();
  const [isRefreshing, startRefreshTransition] = useTransition();
  const [customFrom, setCustomFrom] = useState(fromDateKey);
  const [customTo, setCustomTo] = useState(toDateKey);
  const [showCustomForm, setShowCustomForm] = useState(preset === "ozel");
  const [clientError, setClientError] = useState<string | null>(null);

  function handleCustomSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClientError(null);

    if (!customFrom || !customTo) {
      setClientError("Lütfen hem başlangıç hem bitiş tarihini seçin.");
      return;
    }

    if (customFrom > customTo) {
      setClientError("Başlangıç tarihi bitiş tarihinden sonra olamaz.");
      return;
    }

    const spanDays = diffDateKeysInDays(customFrom, customTo);
    if (spanDays > MAX_CUSTOM_RANGE_DAYS) {
      setClientError(
        `Özel tarih aralığı en fazla ${MAX_CUSTOM_RANGE_DAYS} gün olabilir.`
      );
      return;
    }

    const qs = buildAdminDashboardQueryString({
      preset: "ozel",
      fromDateKey: customFrom,
      toDateKey: customTo,
    });
    router.push(qs ? `/panel/yonetim?${qs}` : "/panel/yonetim");
  }

  function handleRefresh() {
    startRefreshTransition(async () => {
      try {
        const result = await refreshAdminDashboardAction();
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

  function handlePrint() {
    window.print();
  }

  const activeError = clientError ?? validationError;

  return (
    <section
      aria-label="Tarih aralığı ve rapor işlemleri"
      className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-xs sm:p-5 print:hidden"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Hazır Tarih Aralığı Seçenekleri */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {STANDARD_PRESETS.map((option) => {
              const active = preset === option;
              const qs = buildAdminDashboardQueryString({ preset: option });
              const href = qs ? `/panel/yonetim?${qs}` : "/panel/yonetim";

              return (
                <Link
                  key={option}
                  href={href}
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    setShowCustomForm(false);
                    setClientError(null);
                  }}
                  className={cn(
                    "inline-flex min-h-11 items-center justify-center rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border bg-surface-muted/70 text-foreground hover:bg-surface-muted"
                  )}
                >
                  {DASHBOARD_PRESET_LABELS[option]}
                </Link>
              );
            })}

            <button
              type="button"
              aria-expanded={showCustomForm}
              onClick={() => {
                setShowCustomForm((prev) => !prev);
                setClientError(null);
              }}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                preset === "ozel" || showCustomForm
                  ? "border-primary bg-primary/10 text-primary ring-1 ring-primary/30"
                  : "border-border bg-surface-muted/70 text-foreground hover:bg-surface-muted"
              )}
            >
              <Calendar aria-hidden="true" className="size-4" />
              <span>Özel Tarih</span>
            </button>
          </div>

          <p className="text-xs text-foreground-muted">
            Gösterilen aralık:{" "}
            <strong className="font-mono text-foreground">
              {formatDateKeyTr(fromDateKey)} – {formatDateKeyTr(toDateKey)}
            </strong>{" "}
            ({dayCount} gün) · Son güncelleme:{" "}
            <span className="font-medium text-foreground">
              {formatDateTimeTr(generatedAt)}
            </span>
          </p>
        </div>

        {/* Rapor Dışa Aktarma & Yenileme Aksiyonları */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Yönetici paneli verilerini yenile"
          >
            <RefreshCw
              aria-hidden="true"
              className={cn("size-4", isRefreshing && "animate-spin")}
            />
            <span>{isRefreshing ? "Yenileniyor..." : "Yenile"}</span>
          </Button>

          <Button asChild variant="outline">
            <a href={csvExportUrl}>
              <Download aria-hidden="true" className="size-4" />
              <span>CSV İndir</span>
            </a>
          </Button>

          <Button type="button" variant="secondary" onClick={handlePrint}>
            <Printer aria-hidden="true" className="size-4" />
            <span>Özet Raporu Yazdır</span>
          </Button>
        </div>
      </div>

      {/* Özel Tarih Aralığı Formu */}
      {showCustomForm ? (
        <form
          onSubmit={handleCustomSubmit}
          noValidate
          className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3 sm:items-end"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="dashboard-from-date"
              className="block text-xs font-semibold text-foreground"
            >
              Başlangıç Tarihi
            </label>
            <input
              id="dashboard-from-date"
              name="baslangic"
              type="date"
              value={customFrom}
              max={customTo || undefined}
              onChange={(event) => {
                setCustomFrom(event.target.value);
                setClientError(null);
              }}
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="dashboard-to-date"
              className="block text-xs font-semibold text-foreground"
            >
              Bitiş Tarihi
            </label>
            <input
              id="dashboard-to-date"
              name="bitis"
              type="date"
              value={customTo}
              min={customFrom || undefined}
              onChange={(event) => {
                setCustomTo(event.target.value);
                setClientError(null);
              }}
              className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3 py-2 text-base text-foreground shadow-2xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 sm:text-sm"
              required
            />
          </div>

          <div>
            <Button type="submit" className="w-full sm:w-auto">
              Tarih Aralığını Uygula
            </Button>
          </div>
        </form>
      ) : null}

      {activeError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-status-warning/40 bg-status-warning/10 px-3.5 py-2.5 text-sm text-foreground"
        >
          <AlertCircle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-status-warning"
          />
          <span>{activeError}</span>
        </div>
      ) : null}
    </section>
  );
}
