"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  appendTranscriptToText,
  createTurkishSpeechRecognition,
  extractNewTranscriptSegment,
  formatElapsedSeconds,
  isSecureSpeechContext,
  mapSpeechErrorToTurkish,
  queryMicrophonePermission,
  type BrowserSpeechRecognition,
  type MicrophonePermissionState,
  type SpeechErrorFeedback,
} from "@/lib/web-speech";

export type FaultVoiceInputProps = {
  description: string;
  maxLength: number;
  disabled?: boolean;
  onDescriptionChange: (nextDescription: string) => void;
  onFocusDescription: () => void;
  onListeningChange?: (isListening: boolean) => void;
};

type VoiceStatus = "idle" | "starting" | "listening" | "error";

export function FaultVoiceInput({
  description,
  maxLength,
  disabled = false,
  onDescriptionChange,
  onFocusDescription,
  onListeningChange,
}: FaultVoiceInputProps) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [permissionState, setPermissionState] = useState<MicrophonePermissionState>("unknown");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorFeedback, setErrorFeedback] = useState<SpeechErrorFeedback | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const [undoState, setUndoState] = useState<{
    beforeText: string;
    afterText: string;
  } | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const descriptionRef = useRef(description);
  const onDescriptionChangeRef = useRef(onDescriptionChange);
  const onListeningChangeRef = useRef(onListeningChange);
  const nextResultIndexRef = useRef(0);
  const lastFinalSegmentRef = useRef("");
  const preSessionTextRef = useRef("");
  const sessionAddedCharsRef = useRef(0);
  const intentionalStopRef = useRef(false);
  const hadErrorRef = useRef(false);

  useEffect(() => {
    descriptionRef.current = description;
  }, [description]);

  useEffect(() => {
    onDescriptionChangeRef.current = onDescriptionChange;
  }, [onDescriptionChange]);

  useEffect(() => {
    onListeningChangeRef.current = onListeningChange;
  }, [onListeningChange]);

  // Mikrofon izin durumunu başlangıçta ve değişikliklerde izle (destekleyen tarayıcılarda)
  useEffect(() => {
    let active = true;
    let statusObj: PermissionStatus | null = null;

    const handlePermissionChange = () => {
      if (!active || !statusObj) {
        return;
      }
      const next: MicrophonePermissionState =
        statusObj.state === "granted" ||
        statusObj.state === "prompt" ||
        statusObj.state === "denied"
          ? statusObj.state
          : "unknown";
      setPermissionState(next);
    };

    void queryMicrophonePermission().then((result) => {
      if (!active) {
        return;
      }
      setPermissionState(result.state);
      statusObj = result.statusObj;
      if (statusObj) {
        statusObj.addEventListener("change", handlePermissionChange);
      }
    });

    return () => {
      active = false;
      if (statusObj) {
        statusObj.removeEventListener("change", handlePermissionChange);
      }
    };
  }, []);

  // Dinleme süresini saniye cinsinden say
  useEffect(() => {
    if (status !== "listening") {
      return;
    }

    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [status]);

  // Form gönderilirken veya bileşen devre dışıyken aktif mikrofonu serbest bırak
  useEffect(() => {
    if (!disabled) {
      return;
    }
    const activeRecognition = recognitionRef.current;
    if (activeRecognition) {
      intentionalStopRef.current = true;
      try {
        activeRecognition.abort();
      } catch {
        // Zaten durdurulmuş olabilir
      }
      recognitionRef.current = null;
    }
  }, [disabled]);

  // Bileşen ayrıldığında mikrofonu kesin olarak kapat
  useEffect(() => {
    return () => {
      const activeRecognition = recognitionRef.current;
      if (activeRecognition) {
        intentionalStopRef.current = true;
        try {
          activeRecognition.abort();
        } catch {
          // Temizlik sırasında sessizce geç
        }
        recognitionRef.current = null;
      }
      onListeningChangeRef.current?.(false);
    };
  }, []);

  const isListening = status === "listening";
  const isStarting = status === "starting";
  const isActive = isListening || isStarting;
  const isAtCharLimit = description.length >= maxLength;
  const canUndoLastVoice = undoState !== null && description === undoState.afterText;

  function stopListening() {
    const activeRecognition = recognitionRef.current;
    intentionalStopRef.current = true;

    if (!activeRecognition) {
      setStatus("idle");
      setInterimTranscript("");
      onListeningChangeRef.current?.(false);
      return;
    }

    try {
      activeRecognition.stop();
    } catch {
      try {
        activeRecognition.abort();
      } catch {
        // Zaten kapalı
      }
      recognitionRef.current = null;
      setStatus("idle");
      setInterimTranscript("");
      onListeningChangeRef.current?.(false);
    }
  }

  function startListening() {
    if (disabled || isAtCharLimit) {
      return;
    }

    if (!isSecureSpeechContext()) {
      setErrorFeedback({
        code: "service-not-allowed",
        title: "Güvenli bağlantı (HTTPS) gerekiyor",
        message:
          "Tarayıcı güvenliği nedeniyle sesle giriş yalnızca HTTPS bağlantısında çalışır. Arıza açıklamasını yazarak devam edebilirsiniz.",
        isPermissionError: false,
        suggestRetry: false,
      });
      setStatus("error");
      return;
    }

    const recognition = createTurkishSpeechRecognition();
    if (!recognition) {
      setErrorFeedback(mapSpeechErrorToTurkish("language-not-supported"));
      setStatus("error");
      return;
    }

    // Önceki bir örnek kaldıysa kapat
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Görmezden gel
      }
    }

    nextResultIndexRef.current = 0;
    lastFinalSegmentRef.current = "";
    preSessionTextRef.current = descriptionRef.current;
    sessionAddedCharsRef.current = 0;
    intentionalStopRef.current = false;
    hadErrorRef.current = false;

    setErrorFeedback(null);
    setLimitReached(false);
    setInterimTranscript("");
    setElapsedSeconds(0);
    setUndoState(null);
    setStatus("starting");

    recognition.onstart = () => {
      setPermissionState("granted");
      setStatus("listening");
      onListeningChangeRef.current?.(true);
    };

    recognition.onresult = (event) => {
      let liveInterim = "";
      let reachedMax = false;

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result?.[0]?.transcript ?? "";
        if (!transcript) {
          continue;
        }

        if (result?.isFinal) {
          if (i < nextResultIndexRef.current) {
            continue;
          }
          nextResultIndexRef.current = i + 1;

          const cleanSegment = extractNewTranscriptSegment(
            transcript,
            lastFinalSegmentRef.current
          );
          if (!cleanSegment) {
            continue;
          }

          lastFinalSegmentRef.current = cleanSegment;
          const appended = appendTranscriptToText(
            descriptionRef.current,
            cleanSegment,
            maxLength
          );

          if (appended.addedText) {
            descriptionRef.current = appended.nextText;
            sessionAddedCharsRef.current += appended.addedText.length;
            onDescriptionChangeRef.current(appended.nextText);
          }

          if (appended.truncated) {
            reachedMax = true;
          }
        } else {
          liveInterim = liveInterim ? `${liveInterim} ${transcript}` : transcript;
        }
      }

      setInterimTranscript(liveInterim.trim());

      if (reachedMax) {
        setLimitReached(true);
        intentionalStopRef.current = true;
        try {
          recognition.stop();
        } catch {
          // Zaten durmuş olabilir
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted" && intentionalStopRef.current) {
        return;
      }

      hadErrorRef.current = true;
      const mapped = mapSpeechErrorToTurkish(event.error);
      if (mapped.isPermissionError) {
        setPermissionState("denied");
      }
      setErrorFeedback(mapped);
      setInterimTranscript("");
      setStatus("error");
      onListeningChangeRef.current?.(false);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setInterimTranscript("");
      onListeningChangeRef.current?.(false);

      if (sessionAddedCharsRef.current > 0) {
        setUndoState({
          beforeText: preSessionTextRef.current,
          afterText: descriptionRef.current,
        });
      }

      if (!hadErrorRef.current) {
        setStatus("idle");
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      hadErrorRef.current = true;
      setErrorFeedback(mapSpeechErrorToTurkish("unknown"));
      setStatus("error");
      onListeningChangeRef.current?.(false);
    }
  }

  function handleToggle() {
    if (isActive) {
      stopListening();
    } else {
      startListening();
    }
  }

  function handleContinueByTyping() {
    setErrorFeedback(null);
    setStatus("idle");
    onFocusDescription();
  }

  function handleUndoLastVoice() {
    if (!undoState) {
      return;
    }
    descriptionRef.current = undoState.beforeText;
    onDescriptionChange(undoState.beforeText);
    setUndoState(null);
    setLimitReached(false);
    onFocusDescription();
  }

  const buttonVariant = isListening
    ? "destructive"
    : status === "error" || permissionState === "denied"
      ? "outline"
      : "default";

  return (
    <div
      className={cn(
        "space-y-3 rounded-xl border p-3.5 transition-colors sm:p-4",
        isListening
          ? "border-status-danger/50 bg-status-danger/8"
          : status === "error"
            ? "border-status-warning/50 bg-status-warning/8"
            : "border-border bg-surface-muted/60"
      )}
    >
      {/* Üst satır: belirgin tek dokunuş mikrofon butonu + durum bilgisi */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant={buttonVariant}
          size="lg"
          disabled={disabled || (isAtCharLimit && !isActive)}
          onClick={handleToggle}
          aria-pressed={isActive}
          aria-label={
            isListening
              ? "Sesli dinlemeyi durdur"
              : isStarting
                ? "Mikrofon hazırlanıyor, durdurmak için dokunun"
                : "Türkçe sesle arıza açıklaması anlat"
          }
          className={cn(
            "min-h-12 w-full justify-center text-base font-semibold sm:w-auto sm:min-w-52",
            status === "error" &&
              !isListening &&
              "border-status-warning/60 text-foreground hover:bg-status-warning/12"
          )}
        >
          {isStarting ? (
            <Loader2 aria-hidden="true" className="size-5 animate-spin" />
          ) : isListening ? (
            <Square aria-hidden="true" className="size-4 fill-current" />
          ) : status === "error" || permissionState === "denied" ? (
            <MicOff aria-hidden="true" className="size-5 text-status-warning" />
          ) : (
            <Mic aria-hidden="true" className="size-5" />
          )}

          <span>
            {isStarting
              ? "Mikrofon Hazırlanıyor..."
              : isListening
                ? "Dinlemeyi Durdur"
                : status === "error"
                  ? "Sesli Girişi Tekrar Dene"
                  : "Sesle Anlat"}
          </span>

          {isListening ? (
            <span className="ml-1 inline-flex items-center gap-1 rounded-md bg-destructive-foreground/15 px-2 py-0.5 font-mono text-xs tabular-nums">
              {formatElapsedSeconds(elapsedSeconds)}
            </span>
          ) : null}
        </Button>

        {/* Durum rozeti / izin özeti */}
        <div className="flex items-center gap-2 text-xs text-foreground-muted">
          {isListening ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-2 font-semibold text-status-danger"
            >
              <span className="relative flex size-2.5 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-status-danger opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2.5 rounded-full bg-status-danger" />
              </span>
              <span>Dinleniyor (Türkçe)</span>
            </span>
          ) : permissionState === "granted" ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-status-success">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              <span>Mikrofon izni açık · Tek dokunuşla başla/bitir</span>
            </span>
          ) : permissionState === "denied" ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-status-warning">
              <MicOff aria-hidden="true" className="size-4 shrink-0" />
              <span>Mikrofon izni engelli</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <Info aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span>İlk dokunuşta tarayıcınız mikrofon izni ister</span>
            </span>
          )}
        </div>
      </div>

      {/* Aktif kayıt animasyonu + anlık algılanan metin önizlemesi */}
      {isListening ? (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2.5 rounded-lg border border-status-danger/35 bg-surface p-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="flex h-5 items-end gap-1"
              >
                <span className="voice-wave-bar h-2 w-1 rounded-full bg-status-danger" />
                <span className="voice-wave-bar voice-wave-bar-2 h-4 w-1 rounded-full bg-status-danger" />
                <span className="voice-wave-bar voice-wave-bar-3 h-5 w-1 rounded-full bg-status-danger" />
                <span className="voice-wave-bar voice-wave-bar-4 h-3 w-1 rounded-full bg-status-danger" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                Sizi dinliyorum — konuşmanız açıklamaya yazılıyor
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-status-danger tabular-nums">
              {formatElapsedSeconds(elapsedSeconds)}
            </span>
          </div>

          <p className="rounded-md bg-surface-muted px-3 py-2 text-sm leading-6 text-foreground">
            {interimTranscript ? (
              <>
                <span className="font-medium text-foreground-muted">Algılanıyor: </span>
                <span>{interimTranscript}</span>
              </>
            ) : (
              <span className="text-foreground-muted">
                Konuşmaya başlayın; bitirdiğinizde &quot;Dinlemeyi Durdur&quot; butonuna dokunun.
              </span>
            )}
          </p>
        </div>
      ) : null}

      {/* Hata ve yazıya geçiş önerisi */}
      {errorFeedback ? (
        <div
          role="alert"
          aria-live="assertive"
          className="space-y-3 rounded-lg border border-status-warning/50 bg-surface p-3.5"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-status-warning"
            />
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-foreground">{errorFeedback.title}</p>
              <p className="text-sm leading-6 text-foreground-muted">{errorFeedback.message}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleContinueByTyping}
              className="w-full sm:w-auto"
            >
              <Keyboard aria-hidden="true" className="size-4" />
              <span>Yazarak Devam Et</span>
            </Button>

            {errorFeedback.suggestRetry && !disabled && !isAtCharLimit ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startListening}
                className="w-full sm:w-auto"
              >
                <Mic aria-hidden="true" className="size-4" />
                <span>Tekrar Dene</span>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Karakter sınırı uyarısı */}
      {limitReached || (isAtCharLimit && !isActive) ? (
        <p
          role="status"
          aria-live="polite"
          className="text-xs font-medium leading-5 text-status-warning"
        >
          Açıklama alanı en fazla {maxLength} karakter sınırına ulaştı. Metni düzenleyerek devam
          edebilirsiniz.
        </p>
      ) : null}

      {/* Sesle ekleme tamamlandı geri bildirimi + geri alma */}
      {canUndoLastVoice && !isActive ? (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col gap-2.5 rounded-lg border border-status-success/35 bg-status-success/10 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="inline-flex items-center gap-2 text-xs font-medium leading-5 text-foreground sm:text-sm">
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-status-success" />
            <span>Konuşmanız açıklamaya eklendi. Yukarıdaki metni istediğiniz gibi düzeltebilirsiniz.</span>
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleUndoLastVoice}
            className="shrink-0"
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            <span>Son Eklemeyi Geri Al</span>
          </Button>
        </div>
      ) : null}

      {/* İzin akışı (ilk kullanım veya engelli ise), gürültülü ortam ipucu ve gizlilik notu */}
      <div className="space-y-1.5 border-t border-border/70 pt-2.5 text-xs leading-5 text-foreground-muted">
        {permissionState === "denied" && !errorFeedback ? (
          <p className="flex items-start gap-2 text-foreground">
            <MicOff aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-status-warning" />
            <span>
              <strong className="font-semibold">Mikrofon izni kapalı:</strong> Adres çubuğundaki
              site ayarlarından mikrofon iznini açabilir veya doğrudan yazarak devam edebilirsiniz.
            </span>
          </p>
        ) : null}

        <p className="flex items-start gap-2">
          <Volume2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            <strong className="font-semibold text-foreground">Gürültülü ortam ipucu:</strong>{" "}
            Telefonu ağzınıza yaklaştırın, kısa ve net cümlelerle konuşun. Yazılan metni yukarıda
            düzeltebilirsiniz.
          </span>
        </p>

        <p className="flex items-start gap-2">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-status-success" />
          <span>
            <strong className="font-semibold text-foreground">Gizlilik:</strong> Ses kaydı
            sunucuya gönderilmez veya saklanmaz; yalnızca yazıya çevrilen metin forma eklenir.
          </span>
        </p>
      </div>
    </div>
  );
}
