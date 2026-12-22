import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

/**
 * Veri bulunamadığında kullanıcıyı yönlendiren standart boş durum bileşeni.
 * Tüm metinler React tarafından otomatik olarak kaçışlanarak (escape) gösterilir.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <section
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center sm:py-12",
        className
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full border border-border bg-surface-muted text-foreground-muted">
        <Icon aria-hidden="true" className="size-7" />
      </div>

      <h3 className="mt-4 text-lg font-semibold tracking-tight text-foreground">
        {title}
      </h3>

      <p className="mt-2 max-w-md text-sm leading-6 text-foreground-muted">
        {description}
      </p>

      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </section>
  );
}
