"use client";

import type * as React from "react";
import {
  CircleCheck,
  Info,
  Loader2,
  OctagonAlert,
  TriangleAlert,
} from "lucide-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";
import { useTheme } from "@/components/theme/theme-provider";

function Toaster({ ...props }: ToasterProps) {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      theme={resolvedTheme}
      position="top-right"
      closeButton
      className="toaster group"
      icons={{
        success: <CircleCheck aria-hidden="true" className="size-4 text-status-success" />,
        info: <Info aria-hidden="true" className="size-4 text-status-info" />,
        warning: <TriangleAlert aria-hidden="true" className="size-4 text-status-warning" />,
        error: <OctagonAlert aria-hidden="true" className="size-4 text-status-danger" />,
        loading: <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-lg)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "cn-toast border border-border bg-popover text-popover-foreground shadow-md",
          title: "text-sm font-semibold text-foreground",
          description: "text-sm text-muted-foreground",
          closeButton:
            "border-border bg-surface text-foreground hover:bg-surface-muted",
        },
      }}
      {...props}
    />
  );
}

export { Toaster, toast };
