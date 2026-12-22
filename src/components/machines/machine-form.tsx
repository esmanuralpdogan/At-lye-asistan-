"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { MachineCriticality, MachineStatus } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MachineCriticalityBadge,
  MachineStatusBadge,
} from "@/components/ui/status-badges";
import {
  MACHINE_CRITICALITY_DESCRIPTIONS,
  MACHINE_CRITICALITY_LABELS,
  MACHINE_STATUS_LABELS,
} from "@/lib/domain-labels";
import { formatCurrencyTry } from "@/lib/format";
import {
  MACHINE_CRITICALITY_LIST,
  MACHINE_STATUS_LIST,
  machineFormSchema,
  type MachineFormRawValues,
} from "@/lib/validation/machines";
import {
  createMachineAction,
  updateMachineAction,
  type MachineFormActionState,
} from "@/server/actions/machines";

const CREATE_DRAFT_STORAGE_KEY = "atolye-asistani:machine-create-draft:v1";
const DRAFT_CHANGE_EVENT = "atolye:machine-draft-change";

const DEFAULT_VALUES: MachineFormRawValues = {
  name: "",
  code: "",
  serialNumber: "",
  brand: "",
  model: "",
  location: "",
  installedAt: "",
  criticality: MachineCriticality.MEDIUM,
  status: MachineStatus.ACTIVE,
  hourlyDowntimeCost: "",
};

type FieldErrors = Partial<Record<keyof MachineFormRawValues, string[]>>;

type MachineFormProps = {
  mode: "create" | "edit";
  machineId?: string;
  initialValues?: MachineFormRawValues;
  organizationHourlyDowntimeCost?: number | null;
  cancelHref: string;
};

const initialActionState: MachineFormActionState = {
  status: "idle",
};

function hasDraftContent(values: MachineFormRawValues): boolean {
  return Boolean(
    values.name.trim() ||
      values.code.trim() ||
      values.serialNumber.trim() ||
      values.brand.trim() ||
      values.model.trim() ||
      values.location.trim() ||
      values.installedAt.trim() ||
      values.hourlyDowntimeCost.trim() ||
      values.criticality !== MachineCriticality.MEDIUM ||
      values.status !== MachineStatus.ACTIVE
  );
}

function parseStoredDraft(raw: string | null): MachineFormRawValues | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const criticality = MACHINE_CRITICALITY_LIST.includes(obj.criticality as MachineCriticality)
      ? (obj.criticality as MachineCriticality)
      : MachineCriticality.MEDIUM;
    const status = MACHINE_STATUS_LIST.includes(obj.status as MachineStatus)
      ? (obj.status as MachineStatus)
      : MachineStatus.ACTIVE;

    const restored: MachineFormRawValues = {
      name: typeof obj.name === "string" ? obj.name : "",
      code: typeof obj.code === "string" ? obj.code : "",
      serialNumber: typeof obj.serialNumber === "string" ? obj.serialNumber : "",
      brand: typeof obj.brand === "string" ? obj.brand : "",
      model: typeof obj.model === "string" ? obj.model : "",
      location: typeof obj.location === "string" ? obj.location : "",
      installedAt: typeof obj.installedAt === "string" ? obj.installedAt : "",
      criticality,
      status,
      hourlyDowntimeCost: typeof obj.hourlyDowntimeCost === "string" ? obj.hourlyDowntimeCost : "",
    };

    return hasDraftContent(restored) ? restored : null;
  } catch {
    return null;
  }
}

function subscribeDraftStore(onStoreChange: () => void): () => void {
  const handleChange = () => onStoreChange();
  window.addEventListener("storage", handleChange);
  window.addEventListener(DRAFT_CHANGE_EVENT, handleChange);
  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(DRAFT_CHANGE_EVENT, handleChange);
  };
}

function getDraftStoreSnapshot(): string | null {
  try {
    return window.localStorage.getItem(CREATE_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerDraftSnapshot(): string | null {
  return null;
}

function writeDraftStorage(values: MachineFormRawValues | null): void {
  try {
    if (values && hasDraftContent(values)) {
      window.localStorage.setItem(CREATE_DRAFT_STORAGE_KEY, JSON.stringify(values));
    } else {
      window.localStorage.removeItem(CREATE_DRAFT_STORAGE_KEY);
    }
    window.dispatchEvent(new Event(DRAFT_CHANGE_EVENT));
  } catch {
    // Depolama erişilemiyorsa sessizce devam et
  }
}

export function MachineForm({
  mode,
  machineId,
  initialValues,
  organizationHourlyDowntimeCost,
  cancelHref,
}: MachineFormProps) {
  const router = useRouter();
  const actionFn =
    mode === "edit" && machineId
      ? updateMachineAction.bind(null, machineId)
      : createMachineAction;

  const [state, formAction, isPending] = useActionState(actionFn, initialActionState);
  const rawStoredDraft = useSyncExternalStore(
    subscribeDraftStore,
    getDraftStoreSnapshot,
    getServerDraftSnapshot
  );
  const storedDraft = useMemo(
    () => (mode === "create" ? parseStoredDraft(rawStoredDraft) : null),
    [mode, rawStoredDraft]
  );
  const [editedValues, setEditedValues] = useState<MachineFormRawValues | null>(null);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [clientSummaryError, setClientSummaryError] = useState<string | null>(null);
  const hasHandledSuccessRef = useRef(false);

  const values = editedValues ?? storedDraft ?? initialValues ?? DEFAULT_VALUES;
  const draftRestored = mode === "create" && editedValues === null && storedDraft !== null;

  // Başarılı kayıt/güncelleme sonrası yönlendirme ve geri bildirim
  useEffect(() => {
    if (state.status !== "success" || !state.machineId || hasHandledSuccessRef.current) {
      return;
    }
    hasHandledSuccessRef.current = true;
    if (mode === "create") {
      writeDraftStorage(null);
    }
    toast.success(state.message ?? "Makine kaydedildi.");
    router.push(`/panel/makineler/${state.machineId}`);
    router.refresh();
  }, [mode, router, state]);

  const mergedFieldErrors: FieldErrors = {
    ...(state.status === "error" ? state.fieldErrors : undefined),
    ...clientErrors,
  };

  const summaryError =
    clientSummaryError ?? (state.status === "error" ? (state.message ?? null) : null);

  function updateField<K extends keyof MachineFormRawValues>(
    field: K,
    nextValue: MachineFormRawValues[K]
  ) {
    const nextValues: MachineFormRawValues = { ...values, [field]: nextValue };
    setEditedValues(nextValues);
    if (mode === "create") {
      writeDraftStorage(nextValues);
    }
    setClientSummaryError(null);
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function handleClearDraft() {
    setEditedValues(DEFAULT_VALUES);
    setClientErrors({});
    setClientSummaryError(null);
    writeDraftStorage(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const parsed = machineFormSchema.safeParse(values);
    if (!parsed.success) {
      event.preventDefault();
      setClientErrors(parsed.error.flatten().fieldErrors);
      setClientSummaryError("Lütfen formdaki işaretli alanları düzeltin.");
      return;
    }
    setClientErrors({});
    setClientSummaryError(null);
  }

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto w-full max-w-2xl space-y-6 rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6"
    >
      {draftRestored && mode === "create" ? (
        <div className="flex flex-col gap-3 rounded-lg border border-status-info/35 bg-status-info/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-status-info">
            Yarım kalan makine taslağınız otomatik olarak geri yüklendi.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClearDraft}
            className="shrink-0"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            <span>Taslağı Temizle</span>
          </Button>
        </div>
      ) : null}

      {summaryError ? <FormAlert variant="error" message={summaryError} /> : null}

      <div className="space-y-5">
        {/* Makine Adı */}
        <div className="space-y-1.5">
          <label htmlFor="machine-name" className="block text-sm font-semibold text-foreground">
            Makine Adı <span className="text-status-danger">*</span>
          </label>
          <Input
            id="machine-name"
            name="name"
            type="text"
            autoComplete="off"
            required
            maxLength={120}
            value={values.name}
            onChange={(event) => updateField("name", event.target.value)}
            placeholder="Örn: CNC Dik İşleme Merkezi 1"
            aria-invalid={Boolean(mergedFieldErrors.name?.[0])}
            aria-describedby={mergedFieldErrors.name?.[0] ? "machine-name-error" : undefined}
          />
          {mergedFieldErrors.name?.[0] ? (
            <p id="machine-name-error" role="alert" className="text-sm font-medium text-status-danger">
              {mergedFieldErrors.name[0]}
            </p>
          ) : null}
        </div>

        {/* Makine Kodu */}
        <div className="space-y-1.5">
          <label htmlFor="machine-code" className="block text-sm font-semibold text-foreground">
            Makine Kodu <span className="text-status-danger">*</span>
          </label>
          <Input
            id="machine-code"
            name="code"
            type="text"
            autoComplete="off"
            required
            maxLength={32}
            value={values.code}
            onChange={(event) => updateField("code", event.target.value.toUpperCase())}
            placeholder="Örn: CNC-01"
            className="font-mono uppercase"
            aria-invalid={Boolean(mergedFieldErrors.code?.[0])}
            aria-describedby={
              mergedFieldErrors.code?.[0] ? "machine-code-error" : "machine-code-help"
            }
          />
          {mergedFieldErrors.code?.[0] ? (
            <p id="machine-code-error" role="alert" className="text-sm font-medium text-status-danger">
              {mergedFieldErrors.code[0]}
            </p>
          ) : (
            <p id="machine-code-help" className="text-xs leading-5 text-foreground-muted">
              İşletmenizde her makine için benzersiz kısa kod (harf, rakam ve tire kullanılabilir).
            </p>
          )}
        </div>

        {/* Seri No */}
        <div className="space-y-1.5">
          <label
            htmlFor="machine-serial"
            className="block text-sm font-semibold text-foreground"
          >
            Seri Numarası
          </label>
          <Input
            id="machine-serial"
            name="serialNumber"
            type="text"
            autoComplete="off"
            maxLength={100}
            value={values.serialNumber}
            onChange={(event) => updateField("serialNumber", event.target.value)}
            placeholder="Örn: MZ-2022-0104"
            className="font-mono"
            aria-invalid={Boolean(mergedFieldErrors.serialNumber?.[0])}
            aria-describedby={
              mergedFieldErrors.serialNumber?.[0] ? "machine-serial-error" : undefined
            }
          />
          {mergedFieldErrors.serialNumber?.[0] ? (
            <p
              id="machine-serial-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {mergedFieldErrors.serialNumber[0]}
            </p>
          ) : null}
        </div>

        {/* Marka */}
        <div className="space-y-1.5">
          <label htmlFor="machine-brand" className="block text-sm font-semibold text-foreground">
            Marka
          </label>
          <Input
            id="machine-brand"
            name="brand"
            type="text"
            autoComplete="off"
            maxLength={80}
            value={values.brand}
            onChange={(event) => updateField("brand", event.target.value)}
            placeholder="Örn: Mazak, Durmazlar, Dalgakıran"
            aria-invalid={Boolean(mergedFieldErrors.brand?.[0])}
            aria-describedby={mergedFieldErrors.brand?.[0] ? "machine-brand-error" : undefined}
          />
          {mergedFieldErrors.brand?.[0] ? (
            <p id="machine-brand-error" role="alert" className="text-sm font-medium text-status-danger">
              {mergedFieldErrors.brand[0]}
            </p>
          ) : null}
        </div>

        {/* Model */}
        <div className="space-y-1.5">
          <label htmlFor="machine-model" className="block text-sm font-semibold text-foreground">
            Model
          </label>
          <Input
            id="machine-model"
            name="model"
            type="text"
            autoComplete="off"
            maxLength={80}
            value={values.model}
            onChange={(event) => updateField("model", event.target.value)}
            placeholder="Örn: VCN-530C"
            aria-invalid={Boolean(mergedFieldErrors.model?.[0])}
            aria-describedby={mergedFieldErrors.model?.[0] ? "machine-model-error" : undefined}
          />
          {mergedFieldErrors.model?.[0] ? (
            <p id="machine-model-error" role="alert" className="text-sm font-medium text-status-danger">
              {mergedFieldErrors.model[0]}
            </p>
          ) : null}
        </div>

        {/* Konum */}
        <div className="space-y-1.5">
          <label htmlFor="machine-location" className="block text-sm font-semibold text-foreground">
            Atölye Konumu
          </label>
          <Input
            id="machine-location"
            name="location"
            type="text"
            autoComplete="off"
            maxLength={120}
            value={values.location}
            onChange={(event) => updateField("location", event.target.value)}
            placeholder="Örn: Hat A - Bölüm 1"
            aria-invalid={Boolean(mergedFieldErrors.location?.[0])}
            aria-describedby={
              mergedFieldErrors.location?.[0] ? "machine-location-error" : undefined
            }
          />
          {mergedFieldErrors.location?.[0] ? (
            <p
              id="machine-location-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {mergedFieldErrors.location[0]}
            </p>
          ) : null}
        </div>

        {/* Kurulum Tarihi */}
        <div className="space-y-1.5">
          <label
            htmlFor="machine-installed-at"
            className="block text-sm font-semibold text-foreground"
          >
            Kurulum Tarihi
          </label>
          <Input
            id="machine-installed-at"
            name="installedAt"
            type="date"
            value={values.installedAt}
            onChange={(event) => updateField("installedAt", event.target.value)}
            aria-invalid={Boolean(mergedFieldErrors.installedAt?.[0])}
            aria-describedby={
              mergedFieldErrors.installedAt?.[0] ? "machine-installed-error" : undefined
            }
          />
          {mergedFieldErrors.installedAt?.[0] ? (
            <p
              id="machine-installed-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {mergedFieldErrors.installedAt[0]}
            </p>
          ) : null}
        </div>

        {/* Kritiklik Seviyesi */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="machine-criticality"
              className="block text-sm font-semibold text-foreground"
            >
              Kritiklik Seviyesi <span className="text-status-danger">*</span>
            </label>
            <MachineCriticalityBadge criticality={values.criticality} />
          </div>
          <select
            id="machine-criticality"
            name="criticality"
            value={values.criticality}
            onChange={(event) =>
              updateField("criticality", event.target.value as MachineCriticality)
            }
            aria-invalid={Boolean(mergedFieldErrors.criticality?.[0])}
            aria-describedby={
              mergedFieldErrors.criticality?.[0]
                ? "machine-criticality-error"
                : "machine-criticality-help"
            }
            className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30"
          >
            {MACHINE_CRITICALITY_LIST.map((level) => (
              <option key={level} value={level}>
                {MACHINE_CRITICALITY_LABELS[level]}
              </option>
            ))}
          </select>
          {mergedFieldErrors.criticality?.[0] ? (
            <p
              id="machine-criticality-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {mergedFieldErrors.criticality[0]}
            </p>
          ) : (
            <p id="machine-criticality-help" className="text-xs leading-5 text-foreground-muted">
              {MACHINE_CRITICALITY_DESCRIPTIONS[values.criticality]}
            </p>
          )}
        </div>

        {/* Makine Durumu */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="machine-status" className="block text-sm font-semibold text-foreground">
              Makine Durumu <span className="text-status-danger">*</span>
            </label>
            <MachineStatusBadge status={values.status} />
          </div>
          <select
            id="machine-status"
            name="status"
            value={values.status}
            onChange={(event) => updateField("status", event.target.value as MachineStatus)}
            aria-invalid={Boolean(mergedFieldErrors.status?.[0])}
            aria-describedby={mergedFieldErrors.status?.[0] ? "machine-status-error" : undefined}
            className="flex min-h-11 w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30"
          >
            {MACHINE_STATUS_LIST.map((status) => (
              <option key={status} value={status}>
                {MACHINE_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          {mergedFieldErrors.status?.[0] ? (
            <p
              id="machine-status-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {mergedFieldErrors.status[0]}
            </p>
          ) : null}
        </div>

        {/* Saatlik Duruş Maliyeti (TL) */}
        <div className="space-y-1.5">
          <label htmlFor="machine-cost" className="block text-sm font-semibold text-foreground">
            Saatlik Duruş Maliyeti (TL)
          </label>
          <Input
            id="machine-cost"
            name="hourlyDowntimeCost"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={values.hourlyDowntimeCost}
            onChange={(event) => updateField("hourlyDowntimeCost", event.target.value)}
            placeholder="Örn: 1800 veya 1800,50"
            className="font-mono"
            aria-invalid={Boolean(mergedFieldErrors.hourlyDowntimeCost?.[0])}
            aria-describedby={
              mergedFieldErrors.hourlyDowntimeCost?.[0]
                ? "machine-cost-error"
                : "machine-cost-help"
            }
          />
          {mergedFieldErrors.hourlyDowntimeCost?.[0] ? (
            <p
              id="machine-cost-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {mergedFieldErrors.hourlyDowntimeCost[0]}
            </p>
          ) : (
            <p id="machine-cost-help" className="text-xs leading-5 text-foreground-muted">
              Makine arıza nedeniyle durduğunda saatlik tahmini üretim kaybı (TL).
              {organizationHourlyDowntimeCost !== null &&
              organizationHourlyDowntimeCost !== undefined
                ? ` Boş bırakılırsa işletme varsayılanı (${formatCurrencyTry(organizationHourlyDowntimeCost)}/saat) referans alınır.`
                : ""}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-end">
        <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
          <Link href={cancelHref}>Vazgeç</Link>
        </Button>
        <Button type="submit" size="lg" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Save aria-hidden="true" className="size-4" />
          )}
          <span>
            {isPending
              ? mode === "create"
                ? "Kaydediliyor..."
                : "Güncelleniyor..."
              : mode === "create"
                ? "Makineyi Kaydet"
                : "Değişiklikleri Kaydet"}
          </span>
        </Button>
      </div>
    </form>
  );
}
