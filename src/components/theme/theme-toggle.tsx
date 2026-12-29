"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme, type ThemeMode } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";

type ThemeToggleProps = {
  variant?: "segmented" | "compact";
  className?: string;
};

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeMode;
  label: string;
  Icon: typeof Sun;
}> = [
  { value: "light", label: "Açık", Icon: Sun },
  { value: "dark", label: "Koyu", Icon: Moon },
  { value: "system", label: "Sistem", Icon: Monitor },
];

/**
 * Açık, koyu ve sistem temaları arasında geçiş sağlayan erişilebilir tema kontrolü.
 * Dokunma hedefleri en az 44x44px olacak şekilde tasarlanmıştır.
 */
export function ThemeToggle({ variant = "compact", className }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Tema seçimi"
        className={cn(
          "inline-grid grid-cols-3 gap-1 rounded-lg border border-border bg-surface-muted p-1",
          className
        )}
      >
        {THEME_OPTIONS.map(({ value, label, Icon }) => {
          const isActive = theme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              aria-pressed={isActive}
              className={cn(
                "inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-md px-1.5 py-2 text-xs font-medium transition-colors",
                isActive
                  ? "bg-surface text-foreground shadow-xs ring-1 ring-border"
                  : "text-foreground-muted hover:text-foreground"
              )}
            >
              <Icon aria-hidden="true" className="size-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const nextTheme: ThemeMode = resolvedTheme === "dark" ? "light" : "dark";
  const actionLabel =
    resolvedTheme === "dark" ? "Açık temaya geç" : "Koyu temaya geç";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={() => setTheme(nextTheme)}
      aria-label={actionLabel}
      title={actionLabel}
      className={className}
    >
      {resolvedTheme === "dark" ? (
        <Sun aria-hidden="true" className="size-5" />
      ) : (
        <Moon aria-hidden="true" className="size-5" />
      )}
    </Button>
  );
}
