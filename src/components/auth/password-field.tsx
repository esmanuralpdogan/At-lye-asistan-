"use client";

import { useState } from "react";

type PasswordFieldProps = {
  id: string;
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
};

export function PasswordField({
  id,
  name,
  label,
  autoComplete,
  placeholder,
  hint,
  error,
  required = true,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required={required}
          placeholder={placeholder}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy || undefined}
          className="min-h-12 w-full rounded-lg border border-border bg-surface py-2.5 pl-3.5 pr-14 text-base text-foreground placeholder:text-foreground-muted focus:border-primary"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Parolayı gizle" : "Parolayı göster"}
          aria-pressed={visible}
          className="absolute right-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-xs font-semibold text-foreground-muted hover:bg-surface-muted hover:text-foreground"
        >
          {visible ? "Gizle" : "Göster"}
        </button>
      </div>
      {hint ? (
        <p id={hintId} className="text-xs leading-5 text-foreground-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-status-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
