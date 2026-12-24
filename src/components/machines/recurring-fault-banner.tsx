import Link from "next/link";
import { Filter, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecurringFaultBadge } from "@/components/ui/status-badges";
import { FAULT_CATEGORY_LABELS } from "@/lib/domain-labels";
import type { RecurringFaultPattern } from "@/server/machine-history";

type RecurringFaultBannerProps = {
  machineId: string;
  patterns: readonly RecurringFaultPattern[];
};

function buildPatternSentence(patterns: readonly RecurringFaultPattern[]): string {
  if (patterns.length === 1) {
    const first = patterns[0];
    const categoryLabel = FAULT_CATEGORY_LABELS[first.category];
    return `Bu makinede son ${first.windowDays} günde ${categoryLabel} kategorisinde ${first.count} kez arıza kaydedildi. Geçici onarım yerine kök neden incelemesi ve önleyici bakım önerilir.`;
  }

  const parts = patterns.map(
    (pattern) => `${FAULT_CATEGORY_LABELS[pattern.category]} (${pattern.count} arıza)`
  );
  const last = parts.pop();
  const joined = parts.length > 0 ? `${parts.join(", ")} ve ${last}` : (last ?? "");

  return `Bu makinede son ${patterns[0].windowDays} günde ${joined} kategorilerinde tekrar eden arızalar tespit edildi. Kök neden incelemesi ve önleyici bakım önerilir.`;
}

export function RecurringFaultBanner({
  machineId,
  patterns,
}: RecurringFaultBannerProps) {
  if (patterns.length === 0) {
    return null;
  }

  const sentence = buildPatternSentence(patterns);

  return (
    <section
      role="alert"
      aria-live="polite"
      aria-label="Tekrar eden arıza uyarısı"
      className="rounded-xl border border-status-danger/45 bg-status-danger/10 p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border border-status-danger/35 bg-surface text-status-danger">
            <Repeat2 aria-hidden="true" className="size-5" />
          </span>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Tekrar Eden Arıza Uyarısı
              </h2>
              {patterns.map((pattern) => (
                <RecurringFaultBadge
                  key={pattern.category}
                  count={pattern.count}
                />
              ))}
            </div>
            <p className="max-w-prose text-sm leading-6 text-foreground">
              {sentence}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          {patterns.map((pattern) => (
            <Button key={pattern.category} asChild variant="outline" size="sm">
              <Link
                href={`/panel/makineler/${encodeURIComponent(machineId)}?tur=ariza&kategori=${encodeURIComponent(pattern.category)}&donem=30g#bakim-gecmisi`}
              >
                <Filter aria-hidden="true" className="size-4" />
                <span>
                  {patterns.length === 1
                    ? "Tekrar Edenleri Geçmişte Gör"
                    : `${FAULT_CATEGORY_LABELS[pattern.category]} (${pattern.count})`}
                </span>
              </Link>
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}
