import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, Cog, Plus } from "lucide-react";
import {
  QrLabelPrintSheet,
  type PrintableMachineQrLabel,
} from "@/components/machines/qr-label-print-sheet";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isAdminRole } from "@/lib/roles";
import { qrLabelQuerySchema, type QrLabelLayout } from "@/lib/validation/qr";
import { getMachinesForQrLabels } from "@/server/machines";
import { generateCachedQrSvg } from "@/server/qr-code";
import { buildMachineQrUrl, resolveAppBaseUrl } from "@/server/qr-tokens";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "A4 QR Etiketleri",
  description: "Makinelere yapıştırılacak yazdırılabilir A4 QR kod etiketleri.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

type MachineQrLabelsPageProps = {
  searchParams: Promise<RawSearchParams>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function QrLabelsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="mx-auto h-140 w-full max-w-4xl rounded-xl" />
    </div>
  );
}

async function MachineQrLabelsContent({ searchParams }: MachineQrLabelsPageProps) {
  const rawParams = await searchParams;
  const query = qrLabelQuerySchema.parse({
    makine: firstParam(rawParams.makine),
    duzen: firstParam(rawParams.duzen),
  });

  const nextPath = query.makine
    ? `/panel/makineler/qr-etiketler?makine=${encodeURIComponent(query.makine)}`
    : "/panel/makineler/qr-etiketler";

  const { session, tenantDb } = await requireTenantSession(nextPath);
  const isAdmin = isAdminRole(session.user.role);

  const machines = await getMachinesForQrLabels(tenantDb, query.makine);

  if (machines.length === 0) {
    return (
      <div className="space-y-6">
        <Link
          href="/panel/makineler"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Makine Envanterine Dön</span>
        </Link>

        <EmptyState
          icon={Cog}
          title={
            query.makine
              ? "Etiket üretilecek makine bulunamadı"
              : "Etiket basılacak aktif makine bulunmuyor"
          }
          description={
            query.makine
              ? "İstenen makine işletmenizde bulunamadı. Makine envanterinden bir makine seçebilirsiniz."
              : "Önce makine envanterinize en az bir aktif makine ekleyin; ardından A4 QR etiketlerini yazdırabilirsiniz."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button asChild variant="outline">
                <Link href="/panel/makineler">Makine Envanterine Git</Link>
              </Button>
              {isAdmin && !query.makine ? (
                <Button asChild>
                  <Link href="/panel/makineler/yeni">
                    <Plus aria-hidden="true" className="size-4" />
                    <span>Yeni Makine Ekle</span>
                  </Link>
                </Button>
              ) : null}
            </div>
          }
        />
      </div>
    );
  }

  const requestHeaders = await headers();
  const baseUrl = resolveAppBaseUrl(requestHeaders);
  const isLocalhostBaseUrl =
    baseUrl.includes("://localhost") || baseUrl.includes("://127.0.0.1");

  const labels: PrintableMachineQrLabel[] = await Promise.all(
    machines.map(async (machine) => {
      const qrUrl = buildMachineQrUrl(machine.qrToken, requestHeaders);
      const { dataUrl } = await generateCachedQrSvg(qrUrl, 512);
      const brandModel = [machine.brand, machine.model].filter(Boolean).join(" • ") || null;

      return {
        id: machine.id,
        code: machine.code,
        name: machine.name,
        location: machine.location,
        brandModel,
        qrSvgDataUrl: dataUrl,
      };
    })
  );

  const singleMachineMode = Boolean(query.makine && labels.length === 1);
  const initialLayout: QrLabelLayout = query.duzen ?? (singleMachineMode ? "single" : "grid-4");

  return (
    <QrLabelPrintSheet
      organizationName={session.organization.name}
      labels={labels}
      initialLayout={initialLayout}
      singleMachineMode={singleMachineMode}
      backHref={singleMachineMode ? `/panel/makineler/${labels[0].id}` : "/panel/makineler"}
      backLabel={singleMachineMode ? "Makine Kartına Dön" : "Makine Envanterine Dön"}
      isLocalhostBaseUrl={isLocalhostBaseUrl}
    />
  );
}

export default function MachineQrLabelsPage(props: MachineQrLabelsPageProps) {
  return (
    <Suspense fallback={<QrLabelsSkeleton />}>
      <MachineQrLabelsContent {...props} />
    </Suspense>
  );
}
