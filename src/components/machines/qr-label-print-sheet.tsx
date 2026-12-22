"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckSquare,
  Info,
  LayoutGrid,
  MapPin,
  Printer,
  Square,
  SquareCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QrLabelLayout } from "@/lib/validation/qr";
import { cn } from "@/lib/utils";

export type PrintableMachineQrLabel = {
  id: string;
  code: string;
  name: string;
  location: string | null;
  brandModel: string | null;
  qrSvgDataUrl: string;
};

type QrLabelPrintSheetProps = {
  organizationName: string;
  labels: PrintableMachineQrLabel[];
  initialLayout: QrLabelLayout;
  singleMachineMode: boolean;
  backHref: string;
  backLabel: string;
  isLocalhostBaseUrl: boolean;
};

const LAYOUT_CONFIG: Record<
  QrLabelLayout,
  {
    label: string;
    shortLabel: string;
    perPage: number;
    gridClass: string;
    qrSizePx: number;
    qrImgClass: string;
    cardPaddingClass: string;
    titleClass: string;
  }
> = {
  "grid-4": {
    label: "A4 — Sayfada 4 Büyük Etiket (2×2)",
    shortLabel: "4'lü (2×2)",
    perPage: 4,
    gridClass: "grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-[6mm]",
    qrSizePx: 260,
    qrImgClass: "size-52 sm:size-56 print:size-[56mm]",
    cardPaddingClass: "p-5 print:p-[6mm] print:min-h-[130mm]",
    titleClass: "text-xl print:text-[17pt]",
  },
  "grid-6": {
    label: "A4 — Sayfada 6 Etiket (2×3)",
    shortLabel: "6'lı (2×3)",
    perPage: 6,
    gridClass: "grid-cols-1 gap-3.5 sm:grid-cols-2 print:grid-cols-2 print:gap-[5mm]",
    qrSizePx: 200,
    qrImgClass: "size-44 print:size-[42mm]",
    cardPaddingClass: "p-4 print:p-[4.5mm] print:min-h-[85mm]",
    titleClass: "text-lg print:text-[13.5pt]",
  },
  single: {
    label: "A4 — Tek Büyük Etiket (Tam Sayfa)",
    shortLabel: "Tek Büyük",
    perPage: 1,
    gridClass: "grid-cols-1 gap-6 print:grid-cols-1",
    qrSizePx: 380,
    qrImgClass: "size-72 sm:size-80 print:size-[115mm]",
    cardPaddingClass: "p-8 sm:p-10 print:p-[14mm] print:min-h-[268mm]",
    titleClass: "text-3xl print:text-[26pt]",
  },
};

function chunkLabels<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    pages.push(items.slice(i, i + size));
  }
  return pages;
}

export function QrLabelPrintSheet({
  organizationName,
  labels,
  initialLayout,
  singleMachineMode,
  backHref,
  backLabel,
  isLocalhostBaseUrl,
}: QrLabelPrintSheetProps) {
  const [layout, setLayout] = useState<QrLabelLayout>(initialLayout);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(labels.map((item) => item.id))
  );

  const selectedLabels = useMemo(
    () => labels.filter((item) => selectedIds.has(item.id)),
    [labels, selectedIds]
  );

  const activeConfig = LAYOUT_CONFIG[layout];
  const pages = useMemo(
    () => chunkLabels(selectedLabels, activeConfig.perPage),
    [selectedLabels, activeConfig.perPage]
  );

  function toggleMachine(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function selectAll() {
    setSelectedIds(new Set(labels.map((item) => item.id)));
  }

  function clearSelection() {
    setSelectedIds(new Set());
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-6 print:space-y-0">
      {/* Ekran Kontrol Paneli — baskıda tamamen gizlenir */}
      <section
        aria-label="QR etiket yazdırma ayarları"
        className="space-y-5 rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6 print:hidden"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Link
              href={backHref}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>{backLabel}</span>
            </Link>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              Yazdırılabilir A4 QR Etiketleri
            </h1>
            <p className="mt-1 text-sm text-foreground-muted">
              {selectedLabels.length} etiket • {pages.length} A4 sayfa hazır. Tarayıcı yazdırma
              ekranında kağıt boyutunu A4 seçerek doğrudan yazdırabilir veya PDF kaydedebilirsiniz.
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={handlePrint}
            disabled={selectedLabels.length === 0}
            className="w-full shrink-0 sm:w-auto"
          >
            <Printer aria-hidden="true" className="size-4" />
            <span>Yazdır / PDF Kaydet</span>
          </Button>
        </div>

        {/* Yerleşim Seçici */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground-muted">
            <LayoutGrid aria-hidden="true" className="size-3.5" />
            <span>A4 Etiket Yerleşimi</span>
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="A4 etiket yerleşimi">
            {(["grid-4", "grid-6", "single"] as const).map((option) => {
              const active = layout === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setLayout(option)}
                  className={cn(
                    "flex min-h-11 items-center justify-center rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary ring-1 ring-primary/30"
                      : "border-border bg-surface-muted/60 text-foreground hover:bg-surface-muted"
                  )}
                >
                  {LAYOUT_CONFIG[option].shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-foreground-muted">{activeConfig.label}</p>
        </div>

        {/* Toplu modda makine seçimi */}
        {!singleMachineMode && labels.length > 1 ? (
          <div className="space-y-2.5 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">
                Basılacak Makineler ({selectedLabels.length} / {labels.length})
              </p>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={selectAll}>
                  <CheckSquare aria-hidden="true" className="size-4" />
                  <span>Tümünü Seç</span>
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={clearSelection}>
                  Temizle
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {labels.map((item) => {
                const checked = selectedIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleMachine(item.id)}
                    className={cn(
                      "inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-sm transition-colors",
                      checked
                        ? "border-primary/40 bg-primary/10 font-semibold text-foreground"
                        : "border-border bg-surface-muted/50 text-foreground-muted hover:bg-surface-muted"
                    )}
                  >
                    {checked ? (
                      <SquareCheck aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    ) : (
                      <Square aria-hidden="true" className="size-4 shrink-0" />
                    )}
                    <span className="font-mono text-xs">{item.code}</span>
                    <span className="max-w-44 truncate">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {isLocalhostBaseUrl ? (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-status-info/30 bg-status-info/10 px-3.5 py-3 text-xs leading-5 text-foreground"
          >
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
            <p>
              <strong>Telefonla okutma ipucu:</strong> Şu an <code>localhost</code> üzerinden
              açıyorsunuz. Gerçek telefon kamerasıyla test etmek için bu sayfayı aynı Wi-Fi
              ağındaki bilgisayarınızın yerel IP adresiyle (ör. <code>http://192.168.x.x:3000</code>)
              açtığınızda QR kodları otomatik olarak o adrese göre üretilir.
            </p>
          </div>
        ) : null}
      </section>

      {/* Yazdırılabilir A4 Etiket Sayfaları */}
      {selectedLabels.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center print:hidden">
          <p className="text-base font-semibold text-foreground">Yazdırılacak makine seçilmedi</p>
          <p className="mt-1 text-sm text-foreground-muted">
            Etiket önizlemesini görmek için yukarıdan en az bir makine seçin.
          </p>
          <Button type="button" variant="outline" onClick={selectAll} className="mt-4">
            Tüm Makineleri Seç
          </Button>
        </div>
      ) : (
        <div className="space-y-6 print:space-y-0">
          {pages.map((pageItems, pageIndex) => {
            const isLastPage = pageIndex === pages.length - 1;

            return (
              <section
                key={`sheet-${pageIndex}`}
                aria-label={`A4 Etiket Sayfası ${pageIndex + 1}`}
                className={cn(
                  "mx-auto w-full max-w-4xl rounded-xl border border-border bg-paper p-4 text-paper-ink shadow-sm sm:p-6 print:mx-0 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none",
                  !isLastPage && "qr-label-sheet-break"
                )}
              >
                <div className="mb-3 flex items-center justify-between border-b border-paper-border pb-2 text-xs font-medium text-paper-ink-muted print:hidden">
                  <span>
                    A4 Önizleme — Sayfa {pageIndex + 1} / {pages.length}
                  </span>
                  <span>{pageItems.length} etiket</span>
                </div>

                <div className={cn("grid", activeConfig.gridClass)}>
                  {pageItems.map((item) => (
                    <article
                      key={item.id}
                      className={cn(
                        "qr-label-card flex flex-col items-center justify-between rounded-xl border-2 border-paper-ink bg-paper text-center text-paper-ink",
                        activeConfig.cardPaddingClass
                      )}
                    >
                      {/* Üst Şerit: İşletme + Makine Kodu */}
                      <div className="flex w-full items-center justify-between gap-2 border-b border-paper-border pb-2.5">
                        <span className="truncate text-left text-xs font-semibold uppercase tracking-wide text-paper-ink-muted print:text-[9pt]">
                          {organizationName}
                        </span>
                        <span className="shrink-0 rounded border border-paper-ink bg-paper-ink px-2.5 py-0.5 font-mono text-xs font-bold tracking-wider text-paper print:text-[10pt]">
                          {item.code}
                        </span>
                      </div>

                      {/* Orta Alan: Büyük, Keskin QR Kod */}
                      <div className="my-3 flex flex-1 items-center justify-center">
                        <Image
                          src={item.qrSvgDataUrl}
                          alt={`${item.name} (${item.code}) QR etiketi`}
                          width={activeConfig.qrSizePx}
                          height={activeConfig.qrSizePx}
                          unoptimized
                          className={cn("block shrink-0", activeConfig.qrImgClass)}
                        />
                      </div>

                      {/* Alt Alan: Makine Adı + Konum + Yönlendirme */}
                      <div className="w-full space-y-1.5 border-t border-paper-border pt-3">
                        <h2
                          className={cn(
                            "font-bold leading-tight tracking-tight text-paper-ink",
                            activeConfig.titleClass
                          )}
                        >
                          {item.name}
                        </h2>

                        {item.location ? (
                          <p className="inline-flex items-center justify-center gap-1 text-xs font-medium text-paper-ink-muted print:text-[10pt]">
                            <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                            <span>{item.location}</span>
                          </p>
                        ) : null}

                        <p className="pt-1 text-xs font-semibold tracking-wide text-paper-ink print:text-[9.5pt]">
                          Arıza bildirmek için QR kodu okutun
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
