"use client";

import { useEffect, useState } from "react";
import { BarChart3, Cog, PieChart as PieChartIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrencyTry, formatHoursTr, formatPercentTr } from "@/lib/format";
import type {
  CategoryDistributionPoint,
  MachineFaultMetric,
  MonthlyDowntimePoint,
} from "@/server/admin-dashboard";

export type AdminChartsGridProps = {
  monthlyDowntime: MonthlyDowntimePoint[];
  machineBreakdown: MachineFaultMetric[];
  categoryDistribution: CategoryDistributionPoint[];
};

const CATEGORY_CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--status-info)",
  "var(--status-neutral)",
] as const;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}

type CustomTooltipPayloadItem<T> = {
  payload?: T;
};

type CustomTooltipProps<T> = {
  active?: boolean;
  payload?: ReadonlyArray<CustomTooltipPayloadItem<T>>;
};

function MonthlyDowntimeTooltip({
  active,
  payload,
}: CustomTooltipProps<MonthlyDowntimePoint>) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-md">
      <p className="font-semibold text-foreground">{item.fullLabel}</p>
      <dl className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Toplam Duruş:</dt>
          <dd className="font-mono font-semibold text-foreground">
            {formatHoursTr(item.downtimeHours)} ({item.downtimeMinutes} dk)
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Arıza Sayısı:</dt>
          <dd className="font-mono font-semibold text-foreground">
            {item.faultCount} ({item.stoppedFaultCount} duruşlu)
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Duruş Maliyeti:</dt>
          <dd className="font-mono font-semibold text-primary">
            {formatCurrencyTry(item.downtimeCost)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function MachineFaultTooltip({
  active,
  payload,
}: CustomTooltipProps<MachineFaultMetric>) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-md">
      <p className="font-semibold text-foreground">
        <span className="font-mono">{item.code}</span> — {item.name}
      </p>
      <dl className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Arıza Sayısı:</dt>
          <dd className="font-mono font-semibold text-foreground">
            {item.faultCount} ({item.openFaultCount} açık)
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Duruş Süresi:</dt>
          <dd className="font-mono font-semibold text-foreground">
            {formatHoursTr(item.downtimeHours)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Tahmini Maliyet:</dt>
          <dd className="font-mono font-semibold text-primary">
            {formatCurrencyTry(item.totalCost)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function CategoryTooltip({
  active,
  payload,
}: CustomTooltipProps<CategoryDistributionPoint>) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-popover p-3 text-xs text-popover-foreground shadow-md">
      <p className="font-semibold text-foreground">{item.label}</p>
      <dl className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Arıza Sayısı:</dt>
          <dd className="font-mono font-semibold text-foreground">
            {item.faultCount} ({formatPercentTr(item.sharePercent)})
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-foreground-muted">Duruş Süresi:</dt>
          <dd className="font-mono font-semibold text-foreground">
            {formatHoursTr(item.downtimeHours)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function ChartEmptyNotice({ message }: { message: string }) {
  return (
    <div className="flex min-h-56 items-center justify-center rounded-lg border border-dashed border-border bg-surface-muted/40 p-6 text-center">
      <p className="max-w-xs text-sm text-foreground-muted">{message}</p>
    </div>
  );
}

export function AdminChartsGrid({
  monthlyDowntime,
  machineBreakdown,
  categoryDistribution,
}: AdminChartsGridProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const animate = !prefersReducedMotion;

  const hasMonthlyData = monthlyDowntime.some(
    (item) => item.downtimeMinutes > 0 || item.faultCount > 0
  );
  const machinesWithFaults = machineBreakdown
    .filter((item) => item.faultCount > 0)
    .slice(0, 10);
  const totalCategoryFaults = categoryDistribution.reduce(
    (sum, item) => sum + item.faultCount,
    0
  );
  const machineChartHeight = Math.max(220, machinesWithFaults.length * 46 + 36);

  return (
    <section aria-label="Duruş ve arıza grafikleri" className="space-y-6">
      {/* Üst Satır: Aylık Duruş + Kategori Dağılımı */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1. Aylık Duruş Grafiği */}
        <Card className="dashboard-print-card lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <BarChart3 aria-hidden="true" className="size-5 shrink-0" />
              <CardTitle>Aylık Duruş Süresi</CardTitle>
            </div>
            <CardDescription>
              Makine duruşuna yol açan arızaların aylara göre toplam duruş saati
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!hasMonthlyData ? (
              <ChartEmptyNotice message="Seçili tarih aralığında duruş veya arıza kaydı bulunmuyor." />
            ) : (
              <>
                <div
                  role="img"
                  aria-label="Aylık toplam makine duruş süresi sütun grafiği"
                  className="h-72 w-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={monthlyDowntime}
                      margin={{ top: 20, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                      />
                      <XAxis
                        dataKey="label"
                        minTickGap={8}
                        tick={{ fill: "var(--foreground-muted)", fontSize: 11 }}
                        tickLine={false}
                        axisLine={{ stroke: "var(--border)" }}
                      />
                      <YAxis
                        tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
                        tickLine={false}
                        axisLine={false}
                        width={46}
                        unit=" sa"
                      />
                      <Tooltip
                        cursor={{ fill: "var(--surface-muted)", opacity: 0.6 }}
                        content={<MonthlyDowntimeTooltip />}
                      />
                      <Bar
                        dataKey="downtimeHours"
                        name="Duruş Saati"
                        fill="var(--chart-1)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={48}
                        isAnimationActive={animate}
                      >
                        <LabelList
                          dataKey="downtimeHours"
                          position="top"
                          formatter={(value: unknown) => {
                            const num = Number(value);
                            if (!Number.isFinite(num) || num <= 0) {
                              return "";
                            }
                            return `${num.toLocaleString("tr-TR", {
                              maximumFractionDigits: 1,
                            })} sa`;
                          }}
                          style={{
                            fill: "var(--foreground)",
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Ekran okuyucular için metin özeti */}
                <ul className="sr-only">
                  {monthlyDowntime.map((item) => (
                    <li key={item.monthKey}>
                      {item.fullLabel}: {formatHoursTr(item.downtimeHours)}, {item.faultCount} arıza
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        {/* 2. Kategori Dağılımı Grafiği */}
        <Card className="dashboard-print-card lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <PieChartIcon aria-hidden="true" className="size-5 shrink-0" />
              <CardTitle>Arıza Kategori Dağılımı</CardTitle>
            </div>
            <CardDescription>
              Seçili dönemdeki arızaların türlerine göre adet ve yüzde payı
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categoryDistribution.length === 0 ? (
              <ChartEmptyNotice message="Seçili tarih aralığında kategorize edilmiş arıza kaydı yok." />
            ) : (
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center lg:flex-col xl:flex-row">
                <div
                  role="img"
                  aria-label="Arıza kategori dağılımı halka grafiği"
                  className="relative mx-auto h-52 w-52 shrink-0"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryDistribution}
                        dataKey="faultCount"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={2}
                        stroke="var(--card)"
                        strokeWidth={2}
                        isAnimationActive={animate}
                      >
                        {categoryDistribution.map((entry, index) => (
                          <Cell
                            key={entry.category}
                            fill={
                              CATEGORY_CHART_COLORS[
                                index % CATEGORY_CHART_COLORS.length
                              ]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CategoryTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-2xl font-bold text-foreground">
                      {totalCategoryFaults}
                    </span>
                    <span className="text-[11px] font-medium text-foreground-muted">
                      Toplam Arıza
                    </span>
                  </div>
                </div>

                {/* Erişilebilir etiketli kategori listesi (renk tek başına anlam taşımaz) */}
                <ul className="min-w-0 flex-1 space-y-2.5">
                  {categoryDistribution.map((item, index) => {
                    const colorVar =
                      CATEGORY_CHART_COLORS[index % CATEGORY_CHART_COLORS.length];
                    return (
                      <li
                        key={item.category}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="size-3 shrink-0 rounded-xs"
                            style={{ backgroundColor: colorVar }}
                          />
                          <span className="truncate font-medium text-foreground">
                            {item.label}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs font-semibold text-foreground-muted">
                          <strong className="text-foreground">{item.faultCount}</strong>{" "}
                          ({formatPercentTr(item.sharePercent)})
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alt Satır: Makine Bazlı Arıza Grafiği */}
      <Card className="dashboard-print-card">
        <CardHeader>
          <div className="flex items-center gap-2 text-primary">
            <Cog aria-hidden="true" className="size-5 shrink-0" />
            <CardTitle>Makine Bazlı Arıza Dağılımı</CardTitle>
          </div>
          <CardDescription>
            Seçili dönemde en çok arıza yaşanan makineler (en fazla 10 makine gösterilir)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {machinesWithFaults.length === 0 ? (
            <ChartEmptyNotice message="Seçili tarih aralığında hiçbir makinede arıza kaydı oluşmamış." />
          ) : (
            <>
              <div
                role="img"
                aria-label="Makine bazlı arıza sayısı yatay çubuk grafiği"
                className="w-full"
                style={{ height: `${machineChartHeight}px` }}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={machinesWithFaults}
                    layout="vertical"
                    margin={{ top: 4, right: 64, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: "var(--foreground-muted)", fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: "var(--border)" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="code"
                      width={76}
                      tick={{
                        fill: "var(--foreground)",
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--surface-muted)", opacity: 0.6 }}
                      content={<MachineFaultTooltip />}
                    />
                    <Bar
                      dataKey="faultCount"
                      name="Arıza Sayısı"
                      fill="var(--chart-2)"
                      radius={[0, 6, 6, 0]}
                      barSize={26}
                      isAnimationActive={animate}
                    >
                      <LabelList
                        dataKey="faultCount"
                        position="right"
                        formatter={(value: unknown) => `${Number(value)} arıza`}
                        style={{
                          fill: "var(--foreground)",
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <ul className="sr-only">
                {machinesWithFaults.map((item) => (
                  <li key={item.machineId}>
                    {item.code} ({item.name}): {item.faultCount} arıza,{" "}
                    {formatHoursTr(item.downtimeHours)} duruş,{" "}
                    {formatCurrencyTry(item.totalCost)} toplam maliyet
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
