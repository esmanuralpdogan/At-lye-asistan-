import sharp from "sharp";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_FAULT_PHOTO_BYTES,
  MAX_FAULT_PHOTO_DIMENSION,
} from "@/lib/validation/faults";

const MAX_INPUT_PIXELS = 40_000_000; // ~40 MP decompression bomb koruması

export type ProcessedFaultImage = {
  buffer: Buffer;
  mimeType: "image/webp";
  sizeBytes: number;
  width: number;
  height: number;
};

export class ImageUploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageUploadValidationError";
  }
}

type DetectedImageFormat = "jpeg" | "png" | "webp";

function normalizeDeclaredMime(rawMime: string): string {
  const lower = rawMime.trim().toLowerCase();
  return lower === "image/jpg" ? "image/jpeg" : lower;
}

/**
 * Yürütülebilir dosya, arşiv veya betik (script / SVG / HTML / PHP / PE / ELF / Mach-O / Shebang)
 * imzalarını kesin olarak reddeder.
 */
function hasExecutableOrScriptSignature(buffer: Buffer): boolean {
  if (buffer.byteLength < 4) {
    return true;
  }

  // Windows PE / EXE / DLL ("MZ")
  if (buffer[0] === 0x4d && buffer[1] === 0x5a) {
    return true;
  }

  // Linux / Unix ELF ("\x7fELF")
  if (
    buffer[0] === 0x7f &&
    buffer[1] === 0x45 &&
    buffer[2] === 0x4c &&
    buffer[3] === 0x46
  ) {
    return true;
  }

  // Mach-O binary (macOS/iOS executables)
  const magic32 = buffer.readUInt32BE(0);
  if (
    magic32 === 0xfeedface ||
    magic32 === 0xfeedfacf ||
    magic32 === 0xcefaedfe ||
    magic32 === 0xcffaedfe ||
    magic32 === 0xcafebabe
  ) {
    return true;
  }

  // Shell / script shebang ("#!")
  if (buffer[0] === 0x23 && buffer[1] === 0x21) {
    return true;
  }

  // ZIP / JAR / APK / DOCX ("PK\x03\x04")
  if (
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  ) {
    return true;
  }

  // PDF ("%PDF")
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return true;
  }

  // Metin tabanlı SVG / HTML / XML / PHP / JS enjeksiyon kontrolü
  const headText = buffer.subarray(0, Math.min(256, buffer.byteLength)).toString("utf8").trimStart().toLowerCase();
  if (
    headText.startsWith("<svg") ||
    headText.startsWith("<?xml") ||
    headText.startsWith("<!doctype") ||
    headText.startsWith("<html") ||
    headText.startsWith("<script") ||
    headText.startsWith("<?php")
  ) {
    return true;
  }

  return false;
}

/**
 * Ham bayt imzasından (magic bytes) gerçek görsel biçimini tespit eder.
 */
function detectRasterImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.byteLength < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

function mimeMatchesFormat(mime: string, format: DetectedImageFormat): boolean {
  if (mime === "image/jpeg" && format === "jpeg") {
    return true;
  }
  if (mime === "image/png" && format === "png") {
    return true;
  }
  if (mime === "image/webp" && format === "webp") {
    return true;
  }
  return false;
}

/**
 * Yüklenen fotoğrafı sunucuda doğrular ve `sharp` ile işler:
 * 1. Boyut (<= 5 MB) ve izin verilen MIME türü doğrulaması
 * 2. Yürütülebilir dosya / betik imzası reddi + magic bytes doğrulaması
 * 3. EXIF yönlendirmesine göre otomatik döndürme (`.rotate()`)
 * 4. En uzun kenarı en fazla 1600px olacak şekilde küçültme
 * 5. Tüm EXIF (GPS konum bilgisi dahil), IPTC ve XMP meta verilerini temizleme
 * 6. WebP formatına dönüştürme
 */
export async function validateAndProcessFaultImage(
  file: File
): Promise<ProcessedFaultImage> {
  if (file.size <= 0) {
    throw new ImageUploadValidationError("Boş fotoğraf dosyası yüklenemez.");
  }

  if (file.size > MAX_FAULT_PHOTO_BYTES) {
    throw new ImageUploadValidationError(
      "Her fotoğraf en fazla 5 MB olabilir. Lütfen daha küçük bir fotoğraf seçin."
    );
  }

  const normalizedMime = normalizeDeclaredMime(file.type);
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedMime)) {
    throw new ImageUploadValidationError(
      "Yalnızca JPG, PNG veya WebP formatında fotoğraf yüklenebilir."
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const rawBuffer = Buffer.from(arrayBuffer);

  if (rawBuffer.byteLength <= 0 || rawBuffer.byteLength > MAX_FAULT_PHOTO_BYTES) {
    throw new ImageUploadValidationError(
      "Fotoğraf boyutu geçersiz veya 5 MB sınırını aşıyor."
    );
  }

  if (hasExecutableOrScriptSignature(rawBuffer)) {
    throw new ImageUploadValidationError(
      "Güvenlik nedeniyle bu dosya türü kabul edilmiyor. Yalnızca gerçek fotoğraf dosyaları yüklenebilir."
    );
  }

  const detectedFormat = detectRasterImageFormat(rawBuffer);
  if (!detectedFormat || !mimeMatchesFormat(normalizedMime, detectedFormat)) {
    throw new ImageUploadValidationError(
      "Dosya içeriği bildirilen görsel biçimiyle uyuşmuyor. Lütfen geçerli bir JPG, PNG veya WebP fotoğrafı seçin."
    );
  }

  try {
    const pipeline = sharp(rawBuffer, {
      failOn: "error",
      limitInputPixels: MAX_INPUT_PIXELS,
    });

    const metadata = await pipeline.metadata();
    if (
      !metadata.format ||
      !["jpeg", "png", "webp"].includes(metadata.format) ||
      !metadata.width ||
      !metadata.height
    ) {
      throw new ImageUploadValidationError(
        "Görsel dosyası doğrulanamadı. Lütfen başka bir fotoğraf deneyin."
      );
    }

    // `.rotate()` EXIF yönlendirmesini piksel olarak uygular.
    // `.withMetadata()` çağrılmadığı için tüm EXIF/GPS konum, kamera ve XMP meta verileri tamamen silinir.
    const { data, info } = await pipeline
      .rotate()
      .resize({
        width: MAX_FAULT_PHOTO_DIMENSION,
        height: MAX_FAULT_PHOTO_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({
        quality: 82,
        effort: 4,
      })
      .toBuffer({ resolveWithObject: true });

    if (data.byteLength <= 0 || data.byteLength > MAX_FAULT_PHOTO_BYTES) {
      throw new ImageUploadValidationError(
        "İşlenen görsel boyut sınırını aşıyor. Lütfen farklı bir fotoğraf seçin."
      );
    }

    return {
      buffer: data,
      mimeType: "image/webp",
      sizeBytes: data.byteLength,
      width: info.width,
      height: info.height,
    };
  } catch (error) {
    if (error instanceof ImageUploadValidationError) {
      throw error;
    }
    throw new ImageUploadValidationError(
      "Fotoğraf işlenemedi. Dosya bozuk veya desteklenmeyen bir görsel olabilir."
    );
  }
}
