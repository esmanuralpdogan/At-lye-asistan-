type FormAlertProps = {
  variant: "error" | "success" | "info";
  message: string;
};

export function FormAlert({ variant, message }: FormAlertProps) {
  const variantClasses =
    variant === "error"
      ? "border-status-danger/40 bg-status-danger/10 text-status-danger"
      : variant === "success"
        ? "border-status-success/40 bg-status-success/10 text-status-success"
        : "border-primary/40 bg-primary/10 text-primary";

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={`rounded-lg border px-4 py-3 text-sm font-medium leading-6 ${variantClasses}`}
    >
      {message}
    </div>
  );
}
