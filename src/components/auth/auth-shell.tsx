import Link from "next/link";
import type { ReactNode } from "react";

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-8 sm:px-6 sm:py-12">
      <main className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center text-sm font-semibold tracking-tight text-primary hover:underline"
          >
            Atölye Asistanı
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-foreground-muted">{description}</p>
        </div>

        {children}

        {footer ? (
          <div className="mt-6 border-t border-border pt-5 text-center text-sm text-foreground-muted">
            {footer}
          </div>
        ) : null}
      </main>
    </div>
  );
}
