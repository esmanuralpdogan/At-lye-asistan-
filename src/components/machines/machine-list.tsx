import Link from "next/link";
import {
  Archive,
  ChevronRight,
  Cog,
  MapPin,
  Pencil,
  Plus,
  SearchX,
  TriangleAlert,
} from "lucide-react";
import { MachineArchiveAction } from "@/components/machines/machine-archive-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  MachineArchivedBadge,
  MachineCriticalityBadge,
  MachineStatusBadge,
  RecurringFaultBadge,
} from "@/components/ui/status-badges";
import { formatCurrencyTry, formatDateTr } from "@/lib/format";
import type { MachineArchiveFilter } from "@/lib/validation/machines";
import type { SerializedMachineListItem } from "@/server/machines";

type MachineListProps = {
  machines: SerializedMachineListItem[];
  isAdmin: boolean;
  hasFilters: boolean;
  activeArchiveFilter: MachineArchiveFilter;
  totalActiveInventory: number;
};

export function MachineList({
  machines,
  isAdmin,
  hasFilters,
  activeArchiveFilter,
  totalActiveInventory,
}: MachineListProps) {
  if (machines.length === 0) {
    if (activeArchiveFilter === "archived" && !hasFilters) {
      return (
        <EmptyState
          icon={Archive}
          title="Arşivlenmiş makine bulunmuyor"
          description="Arşivlediğiniz makineler burada saklanır ve istediğiniz zaman aktif envantere geri alınabilir."
          action={
            <Button asChild variant="outline">
              <Link href="/panel/makineler">Aktif Makinelere Dön</Link>
            </Button>
          }
        />
      );
    }

    if (hasFilters || totalActiveInventory > 0) {
      return (
        <EmptyState
          icon={SearchX}
          title="Aramanızla eşleşen makine bulunamadı"
          description="Farklı bir arama kelimesi deneyebilir veya seçili durum ve kritiklik filtrelerini temizleyebilirsiniz."
          action={
            <Button asChild variant="outline">
              <Link href="/panel/makineler">Filtreleri Temizle</Link>
            </Button>
          }
        />
      );
    }

    return (
      <EmptyState
        icon={Cog}
        title="Henüz kayıtlı makine bulunmuyor"
        description={
          isAdmin
            ? "Atölyenizdeki makineleri ekleyerek arıza bildirimi, bakım geçmişi ve duruş maliyeti takibini başlatabilirsiniz."
            : "İşletme yöneticiniz makine envanterini oluşturduğunda atölyenizdeki makineler burada listelenecektir."
        }
        action={
          isAdmin ? (
            <Button asChild size="lg">
              <Link href="/panel/makineler/yeni">
                <Plus aria-hidden="true" className="size-4" />
                <span>İlk Makineyi Ekle</span>
              </Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <section
      aria-label="Makine listesi"
      className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs"
    >
      {/* Mobil Kart Görünümü (360px - 767px) */}
      <div className="divide-y divide-border md:hidden">
        {machines.map((machine) => {
          const isArchived = machine.archivedAt !== null;
          const brandModel = [machine.brand, machine.model].filter(Boolean).join(" • ");

          return (
            <article key={machine.id} className="space-y-3.5 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                      {machine.code}
                    </span>
                    {isArchived ? <MachineArchivedBadge /> : null}
                  </div>
                  <h2 className="text-base font-semibold leading-snug text-foreground">
                    <Link
                      href={`/panel/makineler/${machine.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {machine.name}
                    </Link>
                  </h2>
                  {brandModel ? (
                    <p className="text-sm text-foreground-muted">{brandModel}</p>
                  ) : null}
                </div>

                <MachineStatusBadge status={machine.status} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <MachineCriticalityBadge criticality={machine.criticality} />
                {machine.hasRecurringFault ? (
                  <RecurringFaultBadge count={machine.recurringFaultHighestCount} />
                ) : null}
                {machine.openFaultCount > 0 ? (
                  <Badge variant="danger">
                    <TriangleAlert aria-hidden="true" />
                    <span>{machine.openFaultCount} açık arıza</span>
                  </Badge>
                ) : null}
              </div>

              <dl className="grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-surface-muted/60 p-3 text-xs">
                <div>
                  <dt className="font-medium text-foreground-muted">Konum</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {machine.location ?? "Belirtilmedi"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground-muted">Saatlik Duruş</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-foreground">
                    {formatCurrencyTry(machine.hourlyDowntimeCost)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground-muted">Seri No</dt>
                  <dd className="mt-0.5 font-mono text-foreground">
                    {machine.serialNumber ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground-muted">Kurulum</dt>
                  <dd className="mt-0.5 text-foreground">{formatDateTr(machine.installedAt)}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Button asChild variant="secondary" size="sm" className="flex-1">
                  <Link href={`/panel/makineler/${machine.id}`}>
                    <span>Makine Kartı</span>
                    <ChevronRight aria-hidden="true" className="size-4" />
                  </Link>
                </Button>

                {isAdmin ? (
                  <>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/panel/makineler/${machine.id}/duzenle`}>
                        <Pencil aria-hidden="true" className="size-4" />
                        <span>Düzenle</span>
                      </Link>
                    </Button>
                    <MachineArchiveAction
                      machineId={machine.id}
                      machineName={machine.name}
                      machineCode={machine.code}
                      isArchived={isArchived}
                      compact
                    />
                  </>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {/* Masaüstü Tablo Görünümü (768px+) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-foreground-muted">
              <th scope="col" className="px-5 py-3.5">
                Makine
              </th>
              <th scope="col" className="px-4 py-3.5">
                Marka / Konum
              </th>
              <th scope="col" className="px-4 py-3.5">
                Durum
              </th>
              <th scope="col" className="px-4 py-3.5">
                Kritiklik
              </th>
              <th scope="col" className="px-4 py-3.5">
                Saatlik Duruş
              </th>
              <th scope="col" className="px-5 py-3.5 text-right">
                İşlemler
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-sm">
            {machines.map((machine) => {
              const isArchived = machine.archivedAt !== null;
              const brandModel = [machine.brand, machine.model].filter(Boolean).join(" • ");

              return (
                <tr key={machine.id} className="transition-colors hover:bg-surface-muted/50">
                  <td className="px-5 py-4 align-middle">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/panel/makineler/${machine.id}`}
                          className="font-semibold text-foreground hover:text-primary hover:underline"
                        >
                          {machine.name}
                        </Link>
                        {machine.hasRecurringFault ? (
                          <RecurringFaultBadge count={machine.recurringFaultHighestCount} />
                        ) : null}
                        {isArchived ? <MachineArchivedBadge /> : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-foreground-muted">
                        <span className="rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono font-semibold text-foreground">
                          {machine.code}
                        </span>
                        {machine.serialNumber ? (
                          <span className="font-mono">SN: {machine.serialNumber}</span>
                        ) : null}
                        {machine.openFaultCount > 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-status-danger">
                            <TriangleAlert aria-hidden="true" className="size-3.5" />
                            <span>{machine.openFaultCount} açık arıza</span>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-4 align-middle">
                    <p className="font-medium text-foreground">{brandModel || "—"}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-foreground-muted">
                      <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                      <span>{machine.location ?? "Konum belirtilmedi"}</span>
                    </p>
                  </td>

                  <td className="px-4 py-4 align-middle">
                    <MachineStatusBadge status={machine.status} />
                  </td>

                  <td className="px-4 py-4 align-middle">
                    <MachineCriticalityBadge criticality={machine.criticality} />
                  </td>

                  <td className="px-4 py-4 align-middle">
                    <p className="font-mono font-semibold text-foreground">
                      {formatCurrencyTry(machine.hourlyDowntimeCost)}
                    </p>
                    <p className="mt-0.5 text-xs text-foreground-muted">
                      Kurulum: {formatDateTr(machine.installedAt)}
                    </p>
                  </td>

                  <td className="px-5 py-4 align-middle">
                    <div className="flex items-center justify-end gap-2">
                      <Button asChild variant="secondary" size="sm">
                        <Link href={`/panel/makineler/${machine.id}`}>Kart</Link>
                      </Button>

                      {isAdmin ? (
                        <>
                          <Button asChild variant="outline" size="sm">
                            <Link
                              href={`/panel/makineler/${machine.id}/duzenle`}
                              aria-label={`${machine.name} makinesini düzenle`}
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                              <span className="sr-only lg:not-sr-only">Düzenle</span>
                            </Link>
                          </Button>
                          <MachineArchiveAction
                            machineId={machine.id}
                            machineName={machine.name}
                            machineCode={machine.code}
                            isArchived={isArchived}
                            compact
                          />
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
