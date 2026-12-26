import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { faultMediaIdSchema } from "@/lib/validation/faults";
import { logger } from "@/server/logger";
import { getServerSession } from "@/server/session";
import { readFaultMediaBuffer, StorageSecurityError } from "@/server/storage";
import { createTenantDb } from "@/server/tenant-db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const SAFE_SERVED_MIME_TYPES = new Set<string>([
  "image/webp",
  "image/jpeg",
  "image/png",
]);

/**
 * Yetkili arıza medyası servis uç noktası.
 * - Dosyalar `public/` klasöründe tutulmaz; bu uç nokta üzerinden oturum ve kiracı izolasyonu
 *   doğrulanarak servis edilir (IDOR önlemi).
 * - Orijinal dosya adı hiçbir zaman saklanmaz veya başlıklarda döndürülmez.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Bu dosyaya erişmek için oturum açmanız gerekiyor." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { id } = await context.params;
  const parsedId = faultMediaIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz dosya kimliği." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const organizationId = session.user.organizationId;
  const tenantDb = createTenantDb(organizationId);

  const media = await tenantDb.faultMedia.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      storageKey: true,
      mimeType: true,
      binaryData: true,
    },
  });

  if (!media || !SAFE_SERVED_MIME_TYPES.has(media.mimeType)) {
    return NextResponse.json(
      { error: "Dosya bulunamadı." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  let fileBuffer: Buffer | null = null;
  try {
    fileBuffer = await readFaultMediaBuffer({
      binaryData: media.binaryData,
      storageKey: media.storageKey,
      organizationId,
    });
  } catch (error) {
    if (error instanceof StorageSecurityError) {
      return NextResponse.json(
        { error: "Dosya bulunamadı." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }
    logger.error("fault_media.read_failed", { error });
    return NextResponse.json(
      { error: "Dosya okunamadı." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!fileBuffer) {
    return NextResponse.json(
      { error: "Dosya bulunamadı." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const etag = `"${createHash("sha256").update(media.storageKey).digest("hex").slice(0, 24)}"`;
  const cacheControl = "private, max-age=86400, immutable";

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": cacheControl,
        Vary: "Cookie",
      },
    });
  }

  const extension =
    media.mimeType === "image/png"
      ? "png"
      : media.mimeType === "image/jpeg"
        ? "jpg"
        : "webp";

  return new NextResponse(new Uint8Array(fileBuffer), {
    status: 200,
    headers: {
      "Content-Type": media.mimeType,
      "Content-Length": String(fileBuffer.byteLength),
      "Content-Disposition": `inline; filename="ariza-fotograf-${media.id}.${extension}"`,
      "Cache-Control": cacheControl,
      ETag: etag,
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
