/**
 * Tarayıcı Web Speech API (tr-TR) yardımcıları ve tip tanımları.
 *
 * Güvenlik notu: Ses verisi hiçbir zaman sunucuya gönderilmez veya yerel/uzak
 * depolamaya kaydedilmez; yalnızca tarayıcı tanıma motorundan dönen metin
 * form alanına aktarılır.
 */

export const SPEECH_RECOGNITION_LANG = "tr-TR";

export type SpeechRecognitionErrorCode =
  | "aborted"
  | "audio-capture"
  | "bad-grammar"
  | "language-not-supported"
  | "network"
  | "no-speech"
  | "not-allowed"
  | "service-not-allowed"
  | "unknown";

export type MicrophonePermissionState = "granted" | "prompt" | "denied" | "unknown";

export interface BrowserSpeechRecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

export interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: BrowserSpeechRecognitionAlternative | undefined;
}

export interface BrowserSpeechRecognitionResultList {
  readonly length: number;
  readonly [index: number]: BrowserSpeechRecognitionResult | undefined;
}

export interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: BrowserSpeechRecognitionResultList;
}

export interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
  readonly message?: string;
}

export interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((event: Event) => void) | null;
  onaudiostart: ((event: Event) => void) | null;
  onspeechstart: ((event: Event) => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: ((event: Event) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const speechWindow = window as WindowWithSpeechRecognition;
  const ctor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
  return typeof ctor === "function" ? ctor : null;
}

export function isWebSpeechApiSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function isSecureSpeechContext(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.isSecureContext !== false;
}

export function createTurkishSpeechRecognition(): BrowserSpeechRecognition | null {
  const RecognitionCtor = getSpeechRecognitionConstructor();
  if (!RecognitionCtor) {
    return null;
  }

  const recognition = new RecognitionCtor();
  recognition.lang = SPEECH_RECOGNITION_LANG;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  return recognition;
}

export async function queryMicrophonePermission(): Promise<{
  state: MicrophonePermissionState;
  statusObj: PermissionStatus | null;
}> {
  if (
    typeof navigator === "undefined" ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== "function"
  ) {
    return { state: "unknown", statusObj: null };
  }

  try {
    const statusObj = await navigator.permissions.query({
      name: "microphone" as PermissionName,
    });
    const state: MicrophonePermissionState =
      statusObj.state === "granted" ||
      statusObj.state === "prompt" ||
      statusObj.state === "denied"
        ? statusObj.state
        : "unknown";
    return { state, statusObj };
  } catch {
    // Safari ve bazı mobil tarayıcılar Permissions API'de "microphone" sorgusunu desteklemez.
    return { state: "unknown", statusObj: null };
  }
}

export function normalizeSpeechErrorCode(rawError: string | undefined): SpeechRecognitionErrorCode {
  switch (rawError) {
    case "aborted":
    case "audio-capture":
    case "bad-grammar":
    case "language-not-supported":
    case "network":
    case "no-speech":
    case "not-allowed":
    case "service-not-allowed":
      return rawError;
    default:
      return "unknown";
  }
}

export type SpeechErrorFeedback = {
  code: SpeechRecognitionErrorCode;
  title: string;
  message: string;
  isPermissionError: boolean;
  suggestRetry: boolean;
};

export function mapSpeechErrorToTurkish(rawError: string | undefined): SpeechErrorFeedback {
  const code = normalizeSpeechErrorCode(rawError);

  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return {
        code,
        title: "Mikrofon izni verilmedi",
        message:
          "Sesle açıklama eklemek için tarayıcı adres çubuğundaki kilit/izin simgesinden mikrofona izin verin. İsterseniz doğrudan yazarak devam edebilirsiniz.",
        isPermissionError: true,
        suggestRetry: true,
      };
    case "audio-capture":
      return {
        code,
        title: "Mikrofon kullanılamıyor",
        message:
          "Cihazda aktif bir mikrofon bulunamadı veya mikrofon başka bir uygulama tarafından kullanılıyor. Arıza açıklamasını yazarak devam edebilirsiniz.",
        isPermissionError: false,
        suggestRetry: true,
      };
    case "no-speech":
      return {
        code,
        title: "Ses algılanamadı",
        message:
          "Konuşma algılanmadı. Gürültülü bir ortamdaysanız telefonu ağzınıza yaklaştırıp kısa cümlelerle tekrar deneyebilir veya yazarak devam edebilirsiniz.",
        isPermissionError: false,
        suggestRetry: true,
      };
    case "network":
      return {
        code,
        title: "Ses tanıma bağlantısı kurulamadı",
        message:
          "Tarayıcının ses tanıma servisine şu an ulaşılamıyor. İnternet bağlantınızı kontrol edip tekrar deneyin ya da yazarak devam edin.",
        isPermissionError: false,
        suggestRetry: true,
      };
    case "language-not-supported":
      return {
        code,
        title: "Türkçe ses tanıma desteklenmiyor",
        message:
          "Bu cihazdaki tarayıcı Türkçe ses tanımayı desteklemiyor. Arıza açıklamasını klavyeyle yazarak devam edebilirsiniz.",
        isPermissionError: false,
        suggestRetry: false,
      };
    case "aborted":
      return {
        code,
        title: "Sesli giriş durduruldu",
        message: "Sesli giriş sonlandırıldı. Dilerseniz tekrar başlatabilir veya yazarak devam edebilirsiniz.",
        isPermissionError: false,
        suggestRetry: true,
      };
    default:
      return {
        code: "unknown",
        title: "Sesli giriş başlatılamadı",
        message:
          "Ses tanıma sırasında beklenmeyen bir sorun oluştu. Arıza açıklamasını yazarak devam edebilirsiniz.",
        isPermissionError: false,
        suggestRetry: true,
      };
  }
}

/**
 * Android Chrome'da continuous modda önceki nihai parçanın tekrar öne eklenmesi
 * durumuna karşı yeni eklenen kısmı ayıklar.
 */
export function extractNewTranscriptSegment(
  incoming: string,
  previousFinalSegment: string
): string {
  const cleanedIncoming = incoming.replace(/\s+/g, " ").trim();
  if (!cleanedIncoming) {
    return "";
  }

  const cleanedPrev = previousFinalSegment.replace(/\s+/g, " ").trim();
  if (!cleanedPrev) {
    return cleanedIncoming;
  }

  const lowerIncoming = cleanedIncoming.toLocaleLowerCase("tr-TR");
  const lowerPrev = cleanedPrev.toLocaleLowerCase("tr-TR");

  if (lowerIncoming === lowerPrev) {
    return "";
  }

  if (lowerIncoming.startsWith(`${lowerPrev} `)) {
    return cleanedIncoming.slice(cleanedPrev.length).trim();
  }

  return cleanedIncoming;
}

/**
 * Konuşulan metni mevcut açıklama metnine temiz boşlukla ve karakter sınırını
 * aşmadan ekler.
 */
export function appendTranscriptToText(
  existingText: string,
  spokenChunk: string,
  maxLength: number
): { nextText: string; addedText: string; truncated: boolean } {
  const normalizedChunk = spokenChunk.replace(/\s+/g, " ").trim();
  if (!normalizedChunk) {
    return { nextText: existingText, addedText: "", truncated: false };
  }

  if (existingText.length >= maxLength) {
    return { nextText: existingText, addedText: "", truncated: true };
  }

  const needsSpace =
    existingText.length > 0 && !/[\s\n]$/.test(existingText);
  const separator = needsSpace ? " " : "";
  const available = maxLength - existingText.length - separator.length;

  if (available <= 0) {
    return { nextText: existingText, addedText: "", truncated: true };
  }

  const truncated = normalizedChunk.length > available;
  const fittedChunk = truncated
    ? normalizedChunk.slice(0, available).trimEnd()
    : normalizedChunk;

  if (!fittedChunk) {
    return { nextText: existingText, addedText: "", truncated: true };
  }

  return {
    nextText: `${existingText}${separator}${fittedChunk}`,
    addedText: fittedChunk,
    truncated,
  };
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
