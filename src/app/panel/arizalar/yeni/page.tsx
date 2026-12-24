import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Archive, ArrowLeft, Cog, TriangleAlert } from "lucide-react";
import { FaultReportForm } from "@/components/faults/fault-report-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTimeTr } from "@/lib/format";
import {
  getActiveMachinesForFaultSelect,
  getMachineForFaultReport,
} from "@/server/faults";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Yeni Arıza Bildirimi",
  description: "Makine için hızlı arıza bildirimi oluşturma ve fotoğraf yükleme ekranı.",
};

type NewFaultPageProps = {
  searchParams: Promise<{ makine?: string }>;
};

function NewFaultSkeleton() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

async function NewFaultContent({ searchParams }: NewFaultPageProps) {
  const params = await searchParams;
  const rawMachineId = typeof params.makine === "string" ? params.makine.trim() : "";
  const nextPath = rawMachineId
    ? `/panel/arizalar/yeni?makine=${encodeURIComponent(rawMachineId)}`
    : "/panel/arizalar/yeni";

  const { tenantDb } = await requireTenantSession(nextPath);

  const [selectedMachine, activeMachines] = await Promise.all([
    rawMachineId ? getMachineForFaultReport(tenantDb, rawMachineId) : Promise.resolve(null),
    rawMachineId ? Promise.resolve([]) : getActiveMachinesForFaultSelect(tenantDb),
  ]);

  const fallbackMachines =
    rawMachineId && !selectedMachine
      ? await getActiveMachinesForFaultSelect(tenantDb)
      : activeMachines;

  const isSelectedArchived = selectedMachine?.archivedAt !== null && selectedMachine !== null;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <header className="rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <Link
          href={
            selectedMachine
              ? `/m/${encodeURIComponent(selectedMachine.qrToken)}`
              : "/panel/arizalar"
          }
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>{selectedMachine ? "Makine QR Sayfasına Dön" : "Arıza Listesine Dön"}</span>
        </Link>

        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          Yeni Arıza Bildirimi
        </h1>
        <p className="mt-1 text-sm leading-6 text-foreground-muted">
          {selectedMachine
            ? "Makine otomatik seçildi. Yazıyla veya sesle açıklama ve varsa fotoğraf ekleyip tek dokunuşla gönderin."
            : "Arıza yaşanan makineyi seçip yazıyla veya sesle açıklama ve fotoğraf ekleyerek bildirimi kaydedin."}
        </p>
      </header>

      {isSelectedArchived && selectedMachine ? (
        <Card className="border-status-warning/40">
          <CardHeader>
            <div className="flex size-12 items-center justify-center rounded-xl bg-status-warning/15 text-status-warning">
              <Archive aria-hidden="true" className="size-6" />
            </div>
            <CardTitle className="mt-3 text-xl">Arşivli makineye arıza bildirilemez</CardTitle>
            <CardDescription className="text-sm leading-6">
              <strong>
                {selectedMachine.code} — {selectedMachine.name}
              </strong>{" "}
              makinesi {formatDateTimeTr(selectedMachine.archivedAt)} tarihinde arşivlenmiş. Aktif
              bir makine seçebilir veya yöneticinizle iletişime geçebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 sm:flex-row">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href="/panel/arizalar/yeni">Başka Makine Seç</Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href="/panel/makineler">Makine Envanterine Git</Link>
            </Button>
          </CardContent>
        </Card>
      ) : selectedMachine ? (
        <FaultReportForm preselectedMachine={selectedMachine} availableMachines={[]} />
      ) : fallbackMachines.length > 0 ? (
        <div className="space-y-4">
          {rawMachineId ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-3 rounded-xl border border-status-warning/40 bg-status-warning/10 p-4 text-sm text-foreground"
            >
              <TriangleAlert
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-status-warning"
              />
              <p>
                Bağlantıdaki makine bulunamadı. Aşağıdaki listeden işletmenize ait bir makine
                seçerek devam edebilirsiniz.
              </p>
            </div>
          ) : null}
          <FaultReportForm preselectedMachine={null} availableMachines={fallbackMachines} />
        </div>
      ) : (
        <EmptyState
          icon={Cog}
          title="Aktif makine bulunamadı"
          description="Arıza bildirimi oluşturabilmek için işletmenizde en az bir aktif makine kayıtlı olmalıdır."
          action={
            <Button asChild size="lg">
              <Link href="/panel/makineler">Makine Envanterine Git</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

export default function NewFaultPage(props: NewFaultPageProps) {
  return (
    <Suspense fallback={<NewFaultSkeleton />}>
      <NewFaultContent {...props} />
    </Suspense>
  );
}
