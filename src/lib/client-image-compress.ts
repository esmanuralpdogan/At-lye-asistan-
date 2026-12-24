"use client";

import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_FAULT_PHOTO_BYTES,
  MAX_FAULT_PHOTO_DIMENSION,
} from "@/lib/validation/faults";

const MAX_RAW_CLIENT_BYTES = 20 * 1024 * 1024; // 20 MB ham kamera fotoğrafı üst sınırı

export type CompressedImageResult = {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
};

export class ClientImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ClientImageError";
  }
}

function isAllowedClientImageType(file: File): boolean {
  const normalized = file.type.toLowerCase();
  if (normalized === "image/jpg") {
    return true;
  }
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalized);
}

function calculateTargetSize(
  width: number,
  height: number,
  maxDimension: number
): { width: number; height: number } {
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height };
  }
  const scale = Math.min(maxDimension / width, maxDimension / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Tarayıcı imageOrientation seçeneğini desteklemiyorsa HTMLImageElement'e düş
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new ClientImageError("Fotoğraf okunamadı. Lütfen geçerli bir görsel seçin."));
      image.src = objectUrl;
    });

    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

/**
 * Yüklemeden önce görseli istemci tarafında en fazla 1600px'e küçültür ve
 * WebP (tarayıcı desteklemiyorsa JPEG) formatında sıkıştırır.
 * Sunucu tarafında `sharp` ile tekrar doğrulanır ve EXIF temizlenir.
 */
export async function compressFaultPhotoOnClient(
  file: File
): Promise<CompressedImageResult> {
  if (!isAllowedClientImageType(file)) {
    throw new ClientImageError(
      "Yalnızca JPG, PNG veya WebP fotoğraf yüklenebilir. Seçilen dosya türü desteklenmiyor."
    );
  }

  if (file.size === 0) {
    throw new ClientImageError("Seçilen fotoğraf dosyası boş görünüyor.");
  }

  if (file.size > MAX_RAW_CLIENT_BYTES) {
    throw new ClientImageError(
      "Seçilen fotoğraf çok büyük (en fazla 20 MB ham dosya işlenebilir). Lütfen daha düşük çözünürlüklü bir fotoğraf seçin."
    );
  }

  const source = await loadImageSource(file);
  try {
    if (source.width <= 0 || source.height <= 0) {
      throw new ClientImageError("Fotoğraf boyutları okunamadı.");
    }

    const target = calculateTargetSize(
      source.width,
      source.height,
      MAX_FAULT_PHOTO_DIMENSION
    );

    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new ClientImageError("Tarayıcı görsel işleme motoru başlatılamadı.");
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    source.draw(ctx, target.width, target.height);

    // Önce WebP dene, destek yoksa JPEG'e düş
    let blob = await canvasToBlob(canvas, "image/webp", 0.82);
    let outputMime = "image/webp";
    let extension = "webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.84);
      outputMime = "image/jpeg";
      extension = "jpg";
    }

    // Hâlâ 5 MB'ı aşıyorsa kaliteyi bir kademe daha düşür
    if (blob && blob.size > MAX_FAULT_PHOTO_BYTES) {
      blob = await canvasToBlob(canvas, outputMime, 0.68);
    }

    if (!blob) {
      throw new ClientImageError("Fotoğraf sıkıştırılamadı. Lütfen tekrar deneyin.");
    }

    if (blob.size > MAX_FAULT_PHOTO_BYTES) {
      throw new ClientImageError(
        "Fotoğraf sıkıştırıldıktan sonra bile 5 MB sınırını aşıyor. Lütfen başka bir fotoğraf seçin."
      );
    }

    // Orijinal dosya adını sunucuya taşımaya gerek yok; genel ad verilir
    const compressedFile = new File([blob], `fotograf.${extension}`, {
      type: outputMime,
      lastModified: Date.now(),
    });

    const previewUrl = URL.createObjectURL(compressedFile);

    return {
      file: compressedFile,
      previewUrl,
      originalBytes: file.size,
      compressedBytes: compressedFile.size,
      width: target.width,
      height: target.height,
    };
  } finally {
    source.cleanup();
  }
}

export function formatFileSizeTr(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  return `${(kb / 1024).toFixed(1).replace(".", ",")} MB`;
}
