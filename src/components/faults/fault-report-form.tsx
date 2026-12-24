"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  Minus,
  OctagonAlert,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { FaultPriority, FaultStatus, MachineStatus } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  FaultPriorityBadge,
  FaultStatusBadge,
  MachineCriticalityBadge,
  MachineStatusBadge,
} from "@/components/ui/status-badges";
import {
  ClientImageError,
  compressFaultPhotoOnClient,
  formatFileSizeTr,
} from "@/lib/client-image-compress";
import { FAULT_PRIORITY_LABELS } from "@/lib/domain-labels";
import { formatDateTimeTr } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  FAULT_PRIORITY_LIST,
  faultReportFormSchema,
  MAX_FAULT_PHOTOS,
} from "@/lib/validation/faults";
import type { FaultMachineOption } from "@/server/faults";

type FieldErrorMap = Partial<
  Record<
    "machineId" | "title" | "description" | "priority" | "machineStopped" | "startedAt" | "photos",
    string[]
  >
>;

type StartedAtMode = "now" | "15m" | "60m" | "custom";

type DraftValues = {
  machineId: string;
  title: string;
  description: string;
  priority: FaultPriority;
  machineStopped: boolean;
  startedAtMode: StartedAtMode;
  startedAtLocal: string;
};

type QueuedPhoto = {
  id: string;
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
};

type CreatedFaultResponse = {
  id: string;
  title: string;
  description: string;
  priority: FaultPriority;
  status: FaultStatus;
  machineStopped: boolean;
  startedAt: string;
  createdAt: string;
  machine: {
    id: string;
    code: string;
    name: string;
    location: string | null;
    status: MachineStatus;
  };
  media: Array<{
    id: string;
    mimeType: string;
    sizeBytes: number;
    width: number | null;
    height: number | null;
    url: string;
  }>;
};

type FaultReportFormProps = {
  preselectedMachine: FaultMachineOption | null;
  availableMachines: FaultMachineOption[];
};

const DRAFT_CHANGE_EVENT = "atolye:fault-draft-change";
const MAX_DESCRIPTION_LENGTH = 2000;

const FaultVoiceInput = dynamic(
  () => import("./fault-voice-input").then((mod) => mod.FaultVoiceInput),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="h-32 animate-pulse rounded-xl border border-border bg-surface-muted/60"
      />
    ),
  }
);

function subscribeSpeechSupport(): () => void {
  return () => {};
}

function getSpeechSupportSnapshot(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const speechWindow = window as Window & {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return (
    typeof speechWindow.SpeechRecognition === "function" ||
    typeof speechWindow.webkitSpeechRecognition === "function"
  );
}

function getDraftStorageKey(preselectedMachineId: string | null): string {
  return preselectedMachineId
    ? `atolye-asistani:fault-draft:v1:${preselectedMachineId}`
    : "atolye-asistani:fault-draft:v1:general";
}

function toLocalDateTimeValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDefaultDraft(machineId: string): DraftValues {
  return {
    machineId,
    title: "",
    description: "",
    priority: FaultPriority.MEDIUM,
    machineStopped: false,
    startedAtMode: "now",
    startedAtLocal: "",
  };
}

function hasDraftContent(values: DraftValues, initialMachineId: string): boolean {
  return Boolean(
    values.title.trim() ||
      values.description.trim() ||
      values.priority !== FaultPriority.MEDIUM ||
      values.machineStopped ||
      values.startedAtMode !== "now" ||
      (initialMachineId === "" && values.machineId !== "")
  );
}

function parseStoredDraft(raw: string | null, lockedMachineId: string): DraftValues | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const priority = FAULT_PRIORITY_LIST.includes(obj.priority as FaultPriority)
      ? (obj.priority as FaultPriority)
      : FaultPriority.MEDIUM;
    const validModes: StartedAtMode[] = ["now", "15m", "60m", "custom"];
    const startedAtMode = validModes.includes(obj.startedAtMode as StartedAtMode)
      ? (obj.startedAtMode as StartedAtMode)
      : "now";

    const restored: DraftValues = {
      machineId:
        lockedMachineId || (typeof obj.machineId === "string" ? obj.machineId : ""),
      title: typeof obj.title === "string" ? obj.title : "",
      description: typeof obj.description === "string" ? obj.description : "",
      priority,
      machineStopped: obj.machineStopped === true,
      startedAtMode,
      startedAtLocal: typeof obj.startedAtLocal === "string" ? obj.startedAtLocal : "",
    };

    return hasDraftContent(restored, lockedMachineId) ? restored : null;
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

function writeDraftStorage(
  storageKey: string,
  values: DraftValues | null,
  initialMachineId: string
): void {
  try {
    if (values && hasDraftContent(values, initialMachineId)) {
      window.localStorage.setItem(storageKey, JSON.stringify(values));
    } else {
      window.localStorage.removeItem(storageKey);
    }
    window.dispatchEvent(new Event(DRAFT_CHANGE_EVENT));
  } catch {
    // Depolama erişilemiyorsa sessizce devam et
  }
}

const PRIORITY_OPTIONS: ReadonlyArray<{
  value: FaultPriority;
  label: string;
  hint: string;
  Icon: typeof Minus;
  activeClass: string;
}> = [
  {
    value: FaultPriority.LOW,
    label: FAULT_PRIORITY_LABELS[FaultPriority.LOW],
    hint: "Üretimi aksatmıyor",
    Icon: ArrowDown,
    activeClass: "border-status-neutral bg-status-neutral/12 text-foreground ring-2 ring-status-neutral/30",
  },
  {
    value: FaultPriority.MEDIUM,
    label: FAULT_PRIORITY_LABELS[FaultPriority.MEDIUM],
    hint: "Planlı müdahale",
    Icon: Minus,
    activeClass: "border-status-info bg-status-info/12 text-foreground ring-2 ring-status-info/30",
  },
  {
    value: FaultPriority.HIGH,
    label: FAULT_PRIORITY_LABELS[FaultPriority.HIGH],
    hint: "Hızlı müdahale gerekir",
    Icon: ArrowUp,
    activeClass: "border-status-warning bg-status-warning/14 text-foreground ring-2 ring-status-warning/30",
  },
  {
    value: FaultPriority.CRITICAL,
    label: FAULT_PRIORITY_LABELS[FaultPriority.CRITICAL],
    hint: "Acil güvenlik / hat duruşu",
    Icon: AlertOctagon,
    activeClass: "border-status-danger bg-status-danger/14 text-foreground ring-2 ring-status-danger/30",
  },
];

function computeStartedAtIso(values: DraftValues): string {
  const now = Date.now();
  if (values.startedAtMode === "15m") {
    return new Date(now - 15 * 60 * 1000).toISOString();
  }
  if (values.startedAtMode === "60m") {
    return new Date(now - 60 * 60 * 1000).toISOString();
  }
  if (values.startedAtMode === "custom" && values.startedAtLocal.trim()) {
    const parsed = new Date(values.startedAtLocal);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
    return values.startedAtLocal;
  }
  return new Date(now).toISOString();
}

export function FaultReportForm({
  preselectedMachine,
  availableMachines,
}: FaultReportFormProps) {
  const lockedMachineId = preselectedMachine?.id ?? "";
  const draftStorageKey = getDraftStorageKey(preselectedMachine?.id ?? null);

  const rawStoredDraft = useSyncExternalStore(
    subscribeDraftStore,
    () => {
      try {
        return window.localStorage.getItem(draftStorageKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  const storedDraft = useMemo(
    () => parseStoredDraft(rawStoredDraft, lockedMachineId),
    [rawStoredDraft, lockedMachineId]
  );

  const [editedValues, setEditedValues] = useState<DraftValues | null>(null);
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<"idle" | "uploading" | "processing">("idle");
  const [createdFault, setCreatedFault] = useState<CreatedFaultResponse | null>(null);
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  const isSpeechSupported = useSyncExternalStore(
    subscribeSpeechSupport,
    getSpeechSupportSnapshot,
    () => false
  );

  const descriptionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const photosRef = useRef<QueuedPhoto[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const values = editedValues ?? storedDraft ?? getDefaultDraft(lockedMachineId);
  const draftRestored = editedValues === null && storedDraft !== null && !createdFault;
  const latestValuesRef = useRef<DraftValues>(values);

  useEffect(() => {
    latestValuesRef.current = values;
  }, [values]);

  const activeMachine = useMemo(() => {
    if (preselectedMachine) {
      return preselectedMachine;
    }
    return availableMachines.find((m) => m.id === values.machineId) ?? null;
  }, [preselectedMachine, availableMachines, values.machineId]);

  function updateFields(patch: Partial<DraftValues>) {
    const nextValues: DraftValues = { ...latestValuesRef.current, ...patch };
    latestValuesRef.current = nextValues;
    setEditedValues(nextValues);
    writeDraftStorage(draftStorageKey, nextValues, lockedMachineId);
    setSummaryError(null);
    setIsNetworkError(false);

    const changedKeys = Object.keys(patch) as Array<keyof DraftValues>;
    setFieldErrors((prev) => {
      let mutated = false;
      const next = { ...prev };
      for (const key of changedKeys) {
        if (key === "startedAtMode" || key === "startedAtLocal") {
          if (next.startedAt) {
            delete next.startedAt;
            mutated = true;
          }
        } else if (key in next) {
          delete next[key as keyof FieldErrorMap];
          mutated = true;
        }
      }
      return mutated ? next : prev;
    });
  }

  function handleClearDraft() {
    const emptyDraft = getDefaultDraft(lockedMachineId);
    latestValuesRef.current = emptyDraft;
    setEditedValues(emptyDraft);
    setFieldErrors({});
    setSummaryError(null);
    setIsNetworkError(false);
    writeDraftStorage(draftStorageKey, null, lockedMachineId);
  }

  async function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) {
      return;
    }

    const incoming = Array.from(fileList);
    const remainingSlots = MAX_FAULT_PHOTOS - photos.length;

    if (remainingSlots <= 0) {
      setFieldErrors((prev) => ({
        ...prev,
        photos: [`En fazla ${MAX_FAULT_PHOTOS} fotoğraf ekleyebilirsiniz.`],
      }));
      return;
    }

    const toProcess = incoming.slice(0, remainingSlots);
    const overflowCount = incoming.length - toProcess.length;

    setIsCompressingPhotos(true);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.photos;
      return next;
    });

    const newlyCompressed: QueuedPhoto[] = [];
    const errors: string[] = [];

    for (const rawFile of toProcess) {
      try {
        const result = await compressFaultPhotoOnClient(rawFile);
        newlyCompressed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          file: result.file,
          previewUrl: result.previewUrl,
          originalBytes: result.originalBytes,
          compressedBytes: result.compressedBytes,
          width: result.width,
          height: result.height,
        });
      } catch (error) {
        const msg =
          error instanceof ClientImageError
            ? error.message
            : "Fotoğraf hazırlanamadı. Lütfen geçerli bir JPG, PNG veya WebP görseli seçin.";
        errors.push(msg);
      }
    }

    if (overflowCount > 0) {
      errors.push(`En fazla ${MAX_FAULT_PHOTOS} fotoğraf eklenebilir; fazla dosyalar atlandı.`);
    }

    if (newlyCompressed.length > 0) {
      setPhotos((prev) => [...prev, ...newlyCompressed]);
    }

    if (errors.length > 0) {
      setFieldErrors((prev) => ({
        ...prev,
        photos: [errors[0]],
      }));
    }

    setIsCompressingPhotos(false);
  }

  function handleRemovePhoto(photoId: string) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== photoId);
    });
    setFieldErrors((prev) => {
      if (!prev.photos) {
        return prev;
      }
      const next = { ...prev };
      delete next.photos;
      return next;
    });
  }

  function resetForNewReport() {
    for (const item of photos) {
      URL.revokeObjectURL(item.previewUrl);
    }
    const emptyDraft = getDefaultDraft(lockedMachineId);
    latestValuesRef.current = emptyDraft;
    setPhotos([]);
    setEditedValues(emptyDraft);
    setFieldErrors({});
    setSummaryError(null);
    setIsNetworkError(false);
    setUploadProgress(0);
    setUploadStage("idle");
    setCreatedFault(null);
    writeDraftStorage(draftStorageKey, null, lockedMachineId);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting || isCompressingPhotos) {
      return;
    }

    const startedAtIso = computeStartedAtIso(values);
    const parsed = faultReportFormSchema.safeParse({
      machineId: values.machineId,
      title: values.title,
      description: values.description,
      priority: values.priority,
      machineStopped: values.machineStopped,
      startedAt: startedAtIso,
    });

    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      setSummaryError("Lütfen formdaki işaretli alanları düzeltin.");
      setIsNetworkError(false);
      return;
    }

    setFieldErrors({});
    setSummaryError(null);
    setIsNetworkError(false);
    setIsSubmitting(true);
    setUploadProgress(0);
    setUploadStage("uploading");

    const formData = new FormData();
    formData.append("machineId", values.machineId);
    formData.append("title", values.title.trim());
    formData.append("description", values.description.trim());
    formData.append("priority", values.priority);
    formData.append("machineStopped", values.machineStopped ? "true" : "false");
    formData.append("startedAt", startedAtIso);

    for (const photo of photos) {
      formData.append("photos", photo.file);
    }

    try {
      const response = await new Promise<{ status: number; body: unknown }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/faults", true);
        xhr.timeout = 45_000;

        xhr.upload.onprogress = (progressEvent) => {
          if (progressEvent.lengthComputable && progressEvent.total > 0) {
            const percent = Math.min(
              100,
              Math.round((progressEvent.loaded / progressEvent.total) * 100)
            );
            setUploadProgress(percent);
            if (percent >= 100) {
              setUploadStage("processing");
            }
          }
        };

        xhr.upload.onload = () => {
          setUploadProgress(100);
          setUploadStage("processing");
        };

        xhr.onload = () => {
          let parsedBody: unknown = null;
          try {
            parsedBody = xhr.responseText ? JSON.parse(xhr.responseText) : null;
          } catch {
            parsedBody = null;
          }
          resolve({ status: xhr.status, body: parsedBody });
        };

        xhr.onerror = () => reject(new Error("NETWORK_ERROR"));
        xhr.ontimeout = () => reject(new Error("NETWORK_TIMEOUT"));
        xhr.onabort = () => reject(new Error("NETWORK_ABORT"));

        xhr.send(formData);
      });

      if (response.status >= 200 && response.status < 300) {
        const payload = response.body as { fault?: CreatedFaultResponse } | null;
        if (payload?.fault) {
          for (const item of photos) {
            URL.revokeObjectURL(item.previewUrl);
          }
          setPhotos([]);
          writeDraftStorage(draftStorageKey, null, lockedMachineId);
          setCreatedFault(payload.fault);
          toast.success("Arıza bildirimi başarıyla kaydedildi.");
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
      }

      const errorPayload = response.body as {
        error?: string;
        fieldErrors?: FieldErrorMap;
      } | null;

      if (response.status === 401) {
        setSummaryError(
          "Oturumunuz sona ermiş görünüyor. Form taslağınız korundu; lütfen tekrar giriş yapıp gönderin."
        );
        return;
      }

      if (response.status >= 500) {
        setIsNetworkError(true);
        setSummaryError(
          errorPayload?.error ??
            "Sunucuda geçici bir sorun oluştu. Yazdığınız bilgiler ve fotoğraflar korundu, lütfen tekrar deneyin."
        );
        return;
      }

      if (errorPayload?.fieldErrors) {
        setFieldErrors(errorPayload.fieldErrors);
      }
      setSummaryError(
        errorPayload?.error ??
          "Bildirim gönderilemedi. Formdaki alanları kontrol edip tekrar deneyin."
      );
    } catch {
      setIsNetworkError(true);
      setSummaryError(
        "İnternet bağlantısı kurulamadı veya istek zaman aşımına uğradı. Yazdığınız bilgiler ve eklediğiniz fotoğraflar korundu. Bağlantınızı kontrol edip tekrar gönderebilirsiniz."
      );
    } finally {
      setIsSubmitting(false);
      setUploadStage("idle");
    }
  }

  // Gönderim sonrası onay ekranı
  if (createdFault) {
    return (
      <Card className="border-status-success/40">
        <CardHeader className="border-b border-border pb-5">
          <div className="flex items-start gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-status-success/15 text-status-success">
              <CheckCircle2 aria-hidden="true" className="size-7" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold tracking-wide text-status-success uppercase">
                Bildirim Kaydedildi
              </p>
              <CardTitle className="text-xl sm:text-2xl">
                Arıza bildiriminiz başarıyla oluşturuldu
              </CardTitle>
              <CardDescription className="text-sm leading-6">
                Kayıt numarası:{" "}
                <span className="font-mono font-semibold text-foreground">
                  #{createdFault.id.slice(-8).toUpperCase()}
                </span>
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5 pt-5">
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-3 rounded-lg border border-status-info/35 bg-status-info/10 p-3.5 text-sm text-foreground"
          >
            <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
            <p className="leading-6">
              <strong className="font-semibold">Yapay zekâ analizi arka planda başlatıldı.</strong>{" "}
              Sayfanın beklemesine gerek yok; önerilen adımları ve güvenlik uyarılarını arıza detay
              sayfasından takip edebilirsiniz.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-muted/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                {createdFault.machine.code}
              </span>
              <MachineStatusBadge status={createdFault.machine.status} />
              <FaultPriorityBadge priority={createdFault.priority} />
              <FaultStatusBadge status={createdFault.status} />
              {createdFault.machineStopped ? (
                <Badge variant="danger">
                  <OctagonAlert aria-hidden="true" />
                  <span>Makine Durdu</span>
                </Badge>
              ) : null}
            </div>

            <div>
              <p className="text-xs font-medium text-foreground-muted">
                {createdFault.machine.name}
                {createdFault.machine.location ? ` · ${createdFault.machine.location}` : ""}
              </p>
              <h2 className="mt-1 text-lg font-semibold text-foreground">{createdFault.title}</h2>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-foreground-muted">
                {createdFault.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3 text-xs text-foreground-muted">
              <span className="inline-flex items-center gap-1.5">
                <Clock aria-hidden="true" className="size-3.5 text-primary" />
                <span>
                  Arıza başlangıç zamanı:{" "}
                  <strong className="text-foreground">
                    {formatDateTimeTr(createdFault.startedAt)}
                  </strong>
                </span>
              </span>
            </div>
          </div>

          {createdFault.media.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-foreground">
                Eklenen Fotoğraflar ({createdFault.media.length})
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {createdFault.media.map((item, idx) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-lg border border-border bg-surface-muted"
                  >
                    <div className="relative aspect-4/3 w-full">
                      <Image
                        src={item.url}
                        alt={`Arıza fotoğrafı ${idx + 1}`}
                        width={item.width ?? 1600}
                        height={item.height ?? 1200}
                        unoptimized
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="px-2.5 py-1.5 font-mono text-[11px] text-foreground-muted">
                      WebP · {formatFileSizeTr(item.sizeBytes)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>

        <CardFooter className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link href={`/panel/arizalar/${createdFault.id}`}>
              <span>Arıza Detayını Görüntüle</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={resetForNewReport}
              className="w-full sm:w-auto"
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>Yeni Arıza Bildir</span>
            </Button>
            <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
              <Link href={`/panel/makineler/${createdFault.machine.id}`}>
                <ClipboardList aria-hidden="true" className="size-4" />
                <span>Makine Kartı</span>
              </Link>
            </Button>
          </div>
        </CardFooter>
      </Card>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-xl border border-border bg-surface p-5 shadow-xs sm:p-6"
    >
      {/* Yarım kalan taslak uyarısı */}
      {draftRestored ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-3 rounded-lg border border-status-info/35 bg-status-info/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm font-medium text-status-info">
            Yarım kalan arıza taslağınız otomatik olarak geri yüklendi.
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

      {/* Ağ hatası veya genel doğrulama uyarısı */}
      {summaryError ? (
        isNetworkError ? (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-start gap-3 rounded-lg border border-status-danger/40 bg-status-danger/10 p-4 text-status-danger"
          >
            <WifiOff aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">Bağlantı Hatası — Formunuz Kaybolmadı</p>
              <p className="text-sm leading-6">{summaryError}</p>
            </div>
          </div>
        ) : (
          <FormAlert variant="error" message={summaryError} />
        )
      ) : null}

      {/* Seçili makine özeti veya makine seçici */}
      {preselectedMachine ? (
        <div className="rounded-xl border border-border bg-surface-muted/70 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
              {preselectedMachine.code}
            </span>
            <MachineStatusBadge status={preselectedMachine.status} />
            <MachineCriticalityBadge criticality={preselectedMachine.criticality} />
          </div>
          <p className="mt-2 text-lg font-semibold text-foreground">{preselectedMachine.name}</p>
          {preselectedMachine.location ? (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-foreground-muted">
              <MapPin aria-hidden="true" className="size-4 shrink-0" />
              <span>{preselectedMachine.location}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="fault-machine" className="block text-sm font-semibold text-foreground">
            Makine <span className="text-status-danger">*</span>
          </label>
          <select
            id="fault-machine"
            name="machineId"
            required
            value={values.machineId}
            onChange={(event) => updateFields({ machineId: event.target.value })}
            aria-invalid={Boolean(fieldErrors.machineId?.[0])}
            aria-describedby={fieldErrors.machineId?.[0] ? "fault-machine-error" : undefined}
            className="flex min-h-12 w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-base text-foreground shadow-2xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30"
          >
            <option value="">Makine seçin...</option>
            {availableMachines.map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.code} — {machine.name}
                {machine.location ? ` (${machine.location})` : ""}
              </option>
            ))}
          </select>
          {fieldErrors.machineId?.[0] ? (
            <p
              id="fault-machine-error"
              role="alert"
              className="text-sm font-medium text-status-danger"
            >
              {fieldErrors.machineId[0]}
            </p>
          ) : activeMachine ? (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <MachineStatusBadge status={activeMachine.status} />
              <MachineCriticalityBadge criticality={activeMachine.criticality} />
            </div>
          ) : null}
        </div>
      )}

      {/* Arıza Başlığı */}
      <div className="space-y-1.5">
        <label htmlFor="fault-title" className="block text-sm font-semibold text-foreground">
          Arıza Başlığı <span className="text-status-danger">*</span>
        </label>
        <Input
          id="fault-title"
          name="title"
          type="text"
          autoComplete="off"
          required
          maxLength={140}
          value={values.title}
          onChange={(event) => updateFields({ title: event.target.value })}
          placeholder="Örn: Ana milde aşırı titreşim ve ses var"
          className="min-h-12 text-base"
          aria-invalid={Boolean(fieldErrors.title?.[0])}
          aria-describedby={fieldErrors.title?.[0] ? "fault-title-error" : "fault-title-help"}
        />
        {fieldErrors.title?.[0] ? (
          <p id="fault-title-error" role="alert" className="text-sm font-medium text-status-danger">
            {fieldErrors.title[0]}
          </p>
        ) : (
          <p id="fault-title-help" className="text-xs leading-5 text-foreground-muted">
            Sorunu tek cümlede özetleyin.
          </p>
        )}
      </div>

      {/* Arıza Açıklaması */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="fault-description"
            className="block text-sm font-semibold text-foreground"
          >
            Açıklama <span className="text-status-danger">*</span>
          </label>
          <span className="font-mono text-xs text-foreground-muted">
            {values.description.length}/{MAX_DESCRIPTION_LENGTH}
          </span>
        </div>

        {/* Web Speech API (tr-TR) — yalnızca destekleyen tarayıcılarda lazy load ile yüklenir */}
        {isSpeechSupported ? (
          <FaultVoiceInput
            description={values.description}
            maxLength={MAX_DESCRIPTION_LENGTH}
            disabled={isSubmitting}
            onDescriptionChange={(nextDescription) =>
              updateFields({ description: nextDescription })
            }
            onFocusDescription={() => {
              descriptionInputRef.current?.focus();
            }}
            onListeningChange={setIsVoiceListening}
          />
        ) : null}

        <textarea
          ref={descriptionInputRef}
          id="fault-description"
          name="description"
          required
          rows={4}
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={values.description}
          onChange={(event) => updateFields({ description: event.target.value })}
          placeholder="Ne zaman başladı, ekranda hata kodu var mı, koku/ses/sızıntı gözlemlediniz mi?"
          aria-invalid={Boolean(fieldErrors.description?.[0])}
          aria-describedby={
            fieldErrors.description?.[0] ? "fault-description-error" : "fault-description-help"
          }
          className={cn(
            "flex min-h-32 w-full rounded-lg border bg-surface px-3.5 py-3 text-base leading-6 text-foreground shadow-2xs transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30",
            isVoiceListening
              ? "border-status-danger/60 ring-2 ring-status-danger/20"
              : "border-input"
          )}
        />
        {fieldErrors.description?.[0] ? (
          <p
            id="fault-description-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {fieldErrors.description[0]}
          </p>
        ) : (
          <p id="fault-description-help" className="text-xs leading-5 text-foreground-muted">
            Teknisyenin doğru parçayla gelmesi için gördüğünüz belirtileri yazın
            {isSpeechSupported ? " veya yukarıdaki mikrofonla anlatın." : "."}
          </p>
        )}
      </div>

      {/* Makine Durdu mu? */}
      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-foreground">
          Makine durdu mu? <span className="text-status-danger">*</span>
        </legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="radiogroup">
          <button
            type="button"
            role="radio"
            aria-checked={!values.machineStopped}
            onClick={() => updateFields({ machineStopped: false })}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              !values.machineStopped
                ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/25"
                : "border-border bg-surface text-foreground-muted hover:bg-surface-muted"
            )}
          >
            <CheckCircle2
              aria-hidden="true"
              className={cn(
                "size-5 shrink-0",
                !values.machineStopped ? "text-primary" : "text-foreground-muted"
              )}
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">
                Hayır, çalışıyor
              </span>
              <span className="block text-xs text-foreground-muted">
                Üretim kısmen veya normal sürüyor
              </span>
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={values.machineStopped}
            onClick={() => updateFields({ machineStopped: true })}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              values.machineStopped
                ? "border-status-danger bg-status-danger/12 text-foreground ring-2 ring-status-danger/30"
                : "border-border bg-surface text-foreground-muted hover:bg-surface-muted"
            )}
          >
            <OctagonAlert
              aria-hidden="true"
              className={cn(
                "size-5 shrink-0",
                values.machineStopped ? "text-status-danger" : "text-foreground-muted"
              )}
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-foreground">
                Evet, makine durdu
              </span>
              <span className="block text-xs text-foreground-muted">
                Makine arızalı işaretlenir, duruş ölçülür
              </span>
            </span>
          </button>
        </div>
        {values.machineStopped ? (
          <p className="text-xs font-medium leading-5 text-status-danger">
            Bildirim gönderildiğinde makinenin durumu otomatik olarak &quot;Arızalı&quot; yapılır ve
            duruş süresi başlangıç zamanından itibaren izlenir.
          </p>
        ) : null}
      </fieldset>

      {/* Aciliyet Seviyesi */}
      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-foreground">
          Aciliyet Seviyesi <span className="text-status-danger">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
          {PRIORITY_OPTIONS.map((option) => {
            const selected = values.priority === option.value;
            const Icon = option.Icon;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateFields({ priority: option.value })}
                className={cn(
                  "flex min-h-14 items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  selected
                    ? option.activeClass
                    : "border-border bg-surface text-foreground-muted hover:bg-surface-muted"
                )}
              >
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">
                    {option.label}
                  </span>
                  <span className="block text-xs leading-4 text-foreground-muted">
                    {option.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {fieldErrors.priority?.[0] ? (
          <p role="alert" className="text-sm font-medium text-status-danger">
            {fieldErrors.priority[0]}
          </p>
        ) : null}
      </fieldset>

      {/* Arıza Başlangıç Zamanı (duruş süresi hesabı için) */}
      <fieldset className="space-y-2.5">
        <legend className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Clock aria-hidden="true" className="size-4 text-primary" />
          <span>Arıza Başlangıç Zamanı</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { mode: "now", label: "Şimdi" },
              { mode: "15m", label: "15 dk önce" },
              { mode: "60m", label: "1 saat önce" },
              { mode: "custom", label: "Saat seç" },
            ] as const
          ).map((preset) => {
            const active = values.startedAtMode === preset.mode;
            return (
              <button
                key={preset.mode}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (preset.mode === "custom" && !values.startedAtLocal) {
                    updateFields({
                      startedAtMode: "custom",
                      startedAtLocal: toLocalDateTimeValue(new Date()),
                    });
                  } else {
                    updateFields({ startedAtMode: preset.mode });
                  }
                }}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  active
                    ? "border-primary bg-primary/12 text-primary"
                    : "border-border bg-surface text-foreground-muted hover:bg-surface-muted hover:text-foreground"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {values.startedAtMode === "custom" ? (
          <div className="space-y-1.5 pt-1">
            <label htmlFor="fault-started-at" className="sr-only">
              Özel arıza başlangıç tarih ve saati
            </label>
            <Input
              id="fault-started-at"
              name="startedAt"
              type="datetime-local"
              value={values.startedAtLocal}
              onChange={(event) => updateFields({ startedAtLocal: event.target.value })}
              aria-invalid={Boolean(fieldErrors.startedAt?.[0])}
              aria-describedby={fieldErrors.startedAt?.[0] ? "fault-started-at-error" : undefined}
              className="min-h-12"
            />
          </div>
        ) : null}

        {fieldErrors.startedAt?.[0] ? (
          <p
            id="fault-started-at-error"
            role="alert"
            className="text-sm font-medium text-status-danger"
          >
            {fieldErrors.startedAt[0]}
          </p>
        ) : (
          <p className="text-xs leading-5 text-foreground-muted">
            Duruş süresi ve bakım analizi bu başlangıç saatine göre hesaplanır.
          </p>
        )}
      </fieldset>

      {/* Fotoğraf Alanı (doğrudan kamera + galeri) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">
            Fotoğraf Ekle (İsteğe Bağlı)
          </span>
          <span className="font-mono text-xs text-foreground-muted">
            {photos.length}/{MAX_FAULT_PHOTOS} fotoğraf
          </span>
        </div>

        {/* Gizli dosya girdileri: kamera (capture="environment") ve galeri */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          aria-label="Telefon kamerasıyla arıza fotoğrafı çek"
          className="sr-only"
          onChange={(event) => {
            void handleFilesSelected(event.target.files);
            event.target.value = "";
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          aria-label="Galeriden arıza fotoğrafı seç"
          className="sr-only"
          onChange={(event) => {
            void handleFilesSelected(event.target.files);
            event.target.value = "";
          }}
        />

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={isSubmitting || isCompressingPhotos || photos.length >= MAX_FAULT_PHOTOS}
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-13 w-full"
          >
            {isCompressingPhotos ? (
              <Loader2 aria-hidden="true" className="size-5 animate-spin" />
            ) : (
              <Camera aria-hidden="true" className="size-5" />
            )}
            <span>Fotoğraf Çek (Kamera)</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting || isCompressingPhotos || photos.length >= MAX_FAULT_PHOTOS}
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-13 w-full"
          >
            <ImagePlus aria-hidden="true" className="size-5" />
            <span>Galeriden Seç</span>
          </Button>
        </div>

        <p className="text-xs leading-5 text-foreground-muted">
          JPG, PNG veya WebP · En fazla 5 MB · Fotoğraflar yüklenmeden önce otomatik küçültülür ve
          konum (EXIF) bilgisi sunucuda temizlenir.
        </p>

        {isCompressingPhotos ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-lg border border-border bg-surface-muted px-3.5 py-2.5 text-sm text-foreground-muted"
          >
            <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />
            <span>Fotoğraf hızlı yükleme için küçültülüyor...</span>
          </div>
        ) : null}

        {fieldErrors.photos?.[0] ? (
          <p role="alert" className="text-sm font-medium text-status-danger">
            {fieldErrors.photos[0]}
          </p>
        ) : null}

        {photos.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Eklenen fotoğraflar">
            {photos.map((photo, index) => (
              <li
                key={photo.id}
                className="group relative overflow-hidden rounded-xl border border-border bg-surface-muted"
              >
                <div className="relative aspect-4/3 w-full">
                  {/* İstemci blob önizlemesi için yerel önizleme etiketi */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.previewUrl}
                    alt={`Seçilen arıza fotoğrafı ${index + 1}`}
                    width={photo.width}
                    height={photo.height}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(photo.id)}
                    disabled={isSubmitting}
                    aria-label={`${index + 1}. fotoğrafı kaldır`}
                    className="absolute top-1.5 right-1.5 inline-flex size-11 items-center justify-center rounded-lg bg-surface/90 text-status-danger shadow-sm backdrop-blur-xs transition-colors hover:bg-status-danger hover:text-destructive-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
                <div className="px-2.5 py-1.5 font-mono text-[11px] leading-4 text-foreground-muted">
                  <span className="block truncate">
                    {formatFileSizeTr(photo.originalBytes)} →{" "}
                    <strong className="text-foreground">
                      {formatFileSizeTr(photo.compressedBytes)}
                    </strong>
                  </span>
                  <span className="block">
                    {photo.width}×{photo.height}px
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Yükleme ilerleme çubuğu */}
      {isSubmitting ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2 rounded-xl border border-primary/30 bg-primary/8 p-4"
        >
          <div className="flex items-center justify-between gap-2 text-sm font-semibold text-foreground">
            <span className="inline-flex items-center gap-2">
              <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />
              <span>
                {uploadStage === "processing"
                  ? "Sunucuda işleniyor ve kaydediliyor..."
                  : photos.length > 0
                    ? `Fotoğraflar yükleniyor... %${uploadProgress}`
                    : "Arıza bildirimi gönderiliyor..."}
              </span>
            </span>
            <span className="font-mono text-xs text-primary">%{uploadProgress}</span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface"
            role="progressbar"
            aria-valuenow={uploadProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Yükleme ilerlemesi"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-150"
              style={{ width: `${Math.max(8, uploadProgress)}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Gönder butonu */}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button
          asChild
          variant="outline"
          size="lg"
          className="w-full sm:w-auto"
        >
          <Link
            href={
              preselectedMachine
                ? `/m/${encodeURIComponent(preselectedMachine.qrToken)}`
                : "/panel/arizalar"
            }
          >
            Vazgeç
          </Link>
        </Button>

        <Button
          type="submit"
          variant="destructive"
          size="lg"
          disabled={isSubmitting || isCompressingPhotos}
          className="min-h-14 w-full text-base font-semibold sm:w-auto sm:min-w-60"
        >
          {isSubmitting ? (
            <Loader2 aria-hidden="true" className="size-5 animate-spin" />
          ) : (
            <Send aria-hidden="true" className="size-5" />
          )}
          <span>
            {isSubmitting
              ? "Gönderiliyor..."
              : isNetworkError
                ? "Tekrar Gönder"
                : "Arıza Bildirimini Gönder"}
          </span>
        </Button>
      </div>
    </form>
  );
}
