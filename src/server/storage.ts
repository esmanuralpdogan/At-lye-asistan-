import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const SAFE_STORAGE_KEY_PATTERN = /^[a-zA-Z0-9_-]{8,64}\/[0-9a-f-]{36}\.webp$/;

export class StorageSecurityError extends Error {
  constructor(message = "Dosya yolu doğrulaması başarısız oldu.") {
    super(message);
    this.name = "StorageSecurityError";
  }
}

/**
 * Herkese açık `public/` klasörü dışında tutulan özel yükleme dizinini döner.
 * `UPLOAD_DIR` ortam değişkeni verilmezse proje kökünde `./storage/uploads` kullanılır.
 */
export function getPrivateUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  const baseDir = configured
    ? path.isAbsolute(configured)
      ? configured
      : path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured)
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), "storage", "uploads");

  const publicDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "public");
  const normalizedBase = path.resolve(/*turbopackIgnore: true*/ baseDir);
  if (
    normalizedBase === publicDir ||
    normalizedBase.startsWith(`${publicDir}${path.sep}`)
  ) {
    throw new StorageSecurityError(
      "Yükleme dizini herkese açık public klasörü içinde olamaz."
    );
  }

  return normalizedBase;
}

/**
 * Orijinal dosya adını kesinlikle kullanmadan kiracıya özel rastgele `storageKey` üretir.
 */
export function generateFaultImageStorageKey(organizationId: string): string {
  if (!/^[a-zA-Z0-9_-]{8,64}$/.test(organizationId)) {
    throw new StorageSecurityError("Geçersiz işletme kimliği.");
  }
  return `${organizationId}/${randomUUID()}.webp`;
}

/**
 * `storageKey` değerini doğrulayıp yalnızca özel yükleme kökü içindeki
 * güvenli mutlak dosya yoluna çözümler (dizin gezintisi / path traversal koruması).
 */
export function resolveSafeStoragePath(
  storageKey: string,
  expectedOrganizationId?: string
): string {
  if (!SAFE_STORAGE_KEY_PATTERN.test(storageKey)) {
    throw new StorageSecurityError("Geçersiz dosya depolama anahtarı.");
  }

  if (expectedOrganizationId && !storageKey.startsWith(`${expectedOrganizationId}/`)) {
    throw new StorageSecurityError("Dosya bu işletmeye ait değil.");
  }

  const root = getPrivateUploadRoot();
  const resolved = path.resolve(root, storageKey);
  const relative = path.relative(root, resolved);

  if (
    relative.startsWith("..") ||
    path.isAbsolute(relative) ||
    !resolved.startsWith(`${root}${path.sep}`)
  ) {
    throw new StorageSecurityError("Dosya yolu izin verilen dizin dışında.");
  }

  return resolved;
}

export async function savePrivateUpload(
  storageKey: string,
  organizationId: string,
  data: Buffer
): Promise<void> {
  const filePath = resolveSafeStoragePath(storageKey, organizationId);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, data, { flag: "wx" });
}

export async function readPrivateUpload(
  storageKey: string,
  organizationId: string
): Promise<Buffer | null> {
  const filePath = resolveSafeStoragePath(storageKey, organizationId);
  try {
    return await readFile(filePath);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ENOENT"
    ) {
      return null;
    }
    throw error;
  }
}

export async function deletePrivateUpload(
  storageKey: string,
  organizationId: string
): Promise<void> {
  try {
    const filePath = resolveSafeStoragePath(storageKey, organizationId);
    await unlink(filePath);
  } catch {
    // Temizleme sırasında dosya zaten yoksa sessizce yok say
  }
}
