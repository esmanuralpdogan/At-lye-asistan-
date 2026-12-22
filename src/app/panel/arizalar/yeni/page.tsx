import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ClipboardList, MapPin, QrCode, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { MachineCriticalityBadge, MachineStatusBadge } from "@/components/ui/status-badges";
import { getMachineDetailById } from "@/server/machines";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Yeni Arıza Bildirimi",
  description: "Seçili makine için yeni arıza bildirimi oluşturma ekranı.",
};

type NewFaultPageProps = {
  searchParams: Promise<{ makine?: string }>;
};

function NewFaultSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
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
  const selectedMachine = rawMachineId
    ? await getMachineDetailById(tenantDb, rawMachineId)
    : null;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <header className="rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <Link
          href={selectedMachine ? `/m/${encodeURIComponent(selectedMachine.qrToken)}` : "/panel/makineler"}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>{selectedMachine ? "Makine QR Sayfasına Dön" : "Makine Envanterine Dön"}</span>
        </Link>

        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
          Yeni Arıza Bildirimi
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          QR kod ile seçilen makine doğrudan forma bağlandı.
        </p>
      </header>

      {selectedMachine ? (
        <Card>
          <CardHeader className="border-b border-border">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                {selectedMachine.code}
              </span>
              <MachineStatusBadge status={selectedMachine.status} />
              <MachineCriticalityBadge criticality={selectedMachine.criticality} />
            </div>
            <CardTitle className="mt-2 text-xl">{selectedMachine.name}</CardTitle>
            {selectedMachine.location ? (
              <CardDescription className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="size-4" />
                <span>{selectedMachine.location}</span>
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4 pt-5">
            <EmptyState
              icon={TriangleAlert}
              title="Arıza bildirim formu bir sonraki fazda açılacak"
              description="QR kod akışı bu makineyi başarıyla doğruladı ve arıza bildirim ekranına aktardı. Fotoğraf yükleme ve arıza kayıt formu Faz 8'de bu alana eklenecektir."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <Button asChild variant="secondary">
                    <Link href={`/panel/makineler/${selectedMachine.id}`}>
                      <ClipboardList aria-hidden="true" className="size-4" />
                      <span>Makine Kartına Git</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/panel/makineler">Tüm Makineler</Link>
                  </Button>
                </div>
              }
              className="py-8"
            />
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={QrCode}
          title="Makine seçilmedi"
          description="Arıza bildirimi başlatmak için makine üzerindeki QR kodu okutun veya envanterden bir makine seçin."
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
