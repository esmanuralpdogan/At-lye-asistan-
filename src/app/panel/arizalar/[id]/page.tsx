import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  ArrowLeft,
  Camera,
  ClipboardList,
  Clock,
  Cog,
  MapPin,
  OctagonAlert,
  User,
} from "lucide-react";
import { FaultStatus, MediaType } from "@/generated/prisma/enums";
import { FaultAiAnalysisCard } from "@/components/faults/fault-ai-analysis-card";
import { FaultPhotoGallery } from "@/components/faults/fault-photo-gallery";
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
  FaultPriorityBadge,
  FaultStatusBadge,
  MachineCriticalityBadge,
  MachineStatusBadge,
} from "@/components/ui/status-badges";
import { FAULT_CATEGORY_LABELS } from "@/lib/domain-labels";
import { formatDateTimeTr, formatDurationMinutesTr } from "@/lib/format";
import {
  getAiAnalysisJobState,
  getUserAiDailyQuota,
  isClaudeApiConfigured,
  type FaultAiAnalysisStateResponse,
} from "@/server/ai-analysis";
import { getFaultDetailById } from "@/server/faults";
import { requireTenantSession } from "@/server/tenant-db";

export const metadata: Metadata = {
  title: "Arıza Detayı",
  description: "Arıza bildirimi ayrıntıları, başlangıç zamanı ve yüklenen fotoğraflar.",
};

type FaultDetailPageProps = {
  params: Promise<{ id: string }>;
};

function FaultDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-40 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Skeleton className="h-72 w-full rounded-xl lg:col-span-8" />
        <Skeleton className="h-72 w-full rounded-xl lg:col-span-4" />
      </div>
    </div>
  );
}

async function FaultDetailContent({ params }: FaultDetailPageProps) {
  const { id } = await params;
  const { session, tenantDb } = await requireTenantSession(`/panel/arizalar/${id}`);
  const [fault, aiQuota] = await Promise.all([
    getFaultDetailById(tenantDb, id),
    getUserAiDailyQuota(tenantDb, session.user.organizationId, session.user.id),
  ]);

  if (!fault) {
    notFound();
  }

  const jobEntry = fault.aiAnalysis
    ? null
    : getAiAnalysisJobState(session.user.organizationId, fault.id);

  const initialAiState: FaultAiAnalysisStateResponse = fault.aiAnalysis
    ? {
        state: "completed",
        analysis: fault.aiAnalysis,
        errorMessage: null,
        quota: aiQuota,
        isConfigured: isClaudeApiConfigured(),
      }
    : jobEntry
      ? {
          state: jobEntry.status,
          analysis: null,
          errorMessage: jobEntry.errorMessage,
          quota: aiQuota,
          isConfigured: isClaudeApiConfigured(),
        }
      : {
          state: "idle",
          analysis: null,
          errorMessage: null,
          quota: aiQuota,
          isConfigured: isClaudeApiConfigured(),
        };

  const imageMedia = fault.media.filter((item) => item.type === MediaType.IMAGE);
  const isOpen =
    fault.status === FaultStatus.OPEN ||
    fault.status === FaultStatus.IN_PROGRESS ||
    fault.status === FaultStatus.WAITING_PART;

  const effectiveDurationMinutes = fault.elapsedMinutes;

  return (
    <div className="space-y-6">
      {/* Başlık Kartı */}
      <header className="rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <Link
          href="/panel/arizalar"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          <span>Arıza Bildirimlerine Dön</span>
        </Link>

        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                #{fault.id.slice(-8).toUpperCase()}
              </span>
              <FaultStatusBadge status={fault.status} />
              <FaultPriorityBadge priority={fault.priority} />
              {fault.machineStopped ? (
                <Badge variant="danger">
                  <OctagonAlert aria-hidden="true" />
                  <span>Makine Durdu</span>
                </Badge>
              ) : null}
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {fault.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground-muted">
              <span className="inline-flex items-center gap-1.5">
                <User aria-hidden="true" className="size-4 shrink-0" />
                <span>Bildiren: {fault.reportedBy.fullName}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden="true" className="size-4 shrink-0" />
                <span>Başlangıç: {formatDateTimeTr(fault.startedAt)}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild variant="secondary">
              <Link href={`/panel/makineler/${fault.machine.id}`}>
                <ClipboardList aria-hidden="true" className="size-4" />
                <span>Makine Kartı</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sol: Açıklama ve Fotoğraflar */}
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle>Arıza Açıklaması</CardTitle>
              <CardDescription>
                Operatör tarafından bildirilen belirtiler ve detaylar.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <p className="max-w-prose whitespace-pre-line text-base leading-7 text-foreground">
                {fault.description}
              </p>
            </CardContent>
          </Card>

          <FaultAiAnalysisCard faultId={fault.id} initialState={initialAiState} />

          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex items-center gap-2 text-primary">
                <Camera aria-hidden="true" className="size-5" />
                <CardTitle>Fotoğraflar ({imageMedia.length})</CardTitle>
              </div>
              <CardDescription>
                Yetkili oturum doğrulamasıyla servis edilen optimize WebP görseller. Büyütmek için
                fotoğrafa dokunun.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <FaultPhotoGallery faultTitle={fault.title} photos={imageMedia} />
            </CardContent>
          </Card>
        </div>

        {/* Sağ: Makine ve Zaman Özeti */}
        <div className="space-y-6 lg:col-span-4">
          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex items-center gap-2 text-primary">
                <Cog aria-hidden="true" className="size-5" />
                <CardTitle>İlgili Makine</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                  {fault.machine.code}
                </span>
                <MachineStatusBadge status={fault.machine.status} />
                <MachineCriticalityBadge criticality={fault.machine.criticality} />
              </div>

              <div>
                <p className="text-base font-semibold text-foreground">{fault.machine.name}</p>
                {fault.machine.brand || fault.machine.model ? (
                  <p className="mt-0.5 text-sm text-foreground-muted">
                    {[fault.machine.brand, fault.machine.model].filter(Boolean).join(" • ")}
                  </p>
                ) : null}
              </div>

              {fault.machine.location ? (
                <p className="inline-flex items-center gap-1.5 text-sm text-foreground-muted">
                  <MapPin aria-hidden="true" className="size-4 shrink-0" />
                  <span>{fault.machine.location}</span>
                </p>
              ) : null}

              <Button asChild variant="outline" className="w-full">
                <Link href={`/panel/makineler/${fault.machine.id}`}>Makine Kartına Git</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex items-center gap-2 text-primary">
                <Clock aria-hidden="true" className="size-5" />
                <CardTitle>Zaman ve Durum Bilgileri</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <dl className="divide-y divide-border text-sm">
                <div className="py-2.5">
                  <dt className="text-xs font-medium text-foreground-muted">Makine Durdu mu?</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {fault.machineStopped ? "Evet, makine durdu" : "Hayır, çalışmaya devam etti"}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-xs font-medium text-foreground-muted">
                    Arıza Başlangıç Zamanı
                  </dt>
                  <dd className="mt-1 font-mono text-foreground">
                    {formatDateTimeTr(fault.startedAt)}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-xs font-medium text-foreground-muted">
                    {isOpen ? "Geçen Süre (Duruş Takibi)" : "Toplam Süre"}
                  </dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {formatDurationMinutesTr(effectiveDurationMinutes)}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-xs font-medium text-foreground-muted">Bildirim Kayıt Zamanı</dt>
                  <dd className="mt-1 font-mono text-foreground">
                    {formatDateTimeTr(fault.createdAt)}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-xs font-medium text-foreground-muted">Kategori</dt>
                  <dd className="mt-1 text-foreground">
                    {FAULT_CATEGORY_LABELS[fault.category]}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-xs font-medium text-foreground-muted">Atanan Teknisyen</dt>
                  <dd className="mt-1 text-foreground">
                    {fault.assignedTo ? fault.assignedTo.fullName : "Henüz atanmadı"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function FaultDetailPage(props: FaultDetailPageProps) {
  return (
    <Suspense fallback={<FaultDetailSkeleton />}>
      <FaultDetailContent {...props} />
    </Suspense>
  );
}
