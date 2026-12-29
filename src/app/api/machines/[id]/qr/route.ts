import { NextResponse, type NextRequest } from "next/server";
import { machineIdSchema } from "@/lib/validation/machines";
import { qrImageQuerySchema } from "@/lib/validation/qr";
import { generateCachedQrPng, generateCachedQrSvg } from "@/server/qr-code";
import { buildMachineQrUrl } from "@/server/qr-tokens";
import { getServerSession } from "@/server/session";
import { createTenantDb } from "@/server/tenant-db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function sanitizeFilenameSegment(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "makine";
}

/**
 * Yetkili makine QR görseli uç noktası.
 * - Oturum zorunludur; makine kullanıcının işletmesine ait değilse 404 döner (IDOR önlemi).
 * - QR içeriği makine ID'si değil, tahmin edilemez `qrToken` ile oluşturulan `/m/[token]` URL'sidir.
 * - Görsel sunucuda üretilir, sunucu belleğinde önbelleğe alınır ve ETag / private Cache-Control ile servis edilir.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Bu işlem için oturum açmanız gerekiyor." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { id } = await context.params;
  const parsedId = machineIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz makine kimliği." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const parsedQuery = qrImageQuerySchema.safeParse({
    format: searchParams.get("format") ?? undefined,
    size: searchParams.get("size") ?? undefined,
    download: searchParams.get("download") ?? undefined,
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "Geçersiz QR görsel parametreleri." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const query = parsedQuery.data;

  const tenantDb = createTenantDb(session.user.organizationId);
  const machine = await tenantDb.machine.findUnique({
    where: { id: parsedId.data },
    select: {
      id: true,
      code: true,
      qrToken: true,
    },
  });

  if (!machine) {
    return NextResponse.json(
      { error: "Makine bulunamadı." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const qrUrl = buildMachineQrUrl(machine.qrToken, request.headers);
  const safeCode = sanitizeFilenameSegment(machine.code);
  const cacheControl = searchParams.has("v")
    ? "private, max-age=86400, immutable"
    : "private, max-age=3600, must-revalidate";

  if (query.format === "svg") {
    const { svg, etag } = await generateCachedQrSvg(qrUrl, query.size);

    if (request.headers.get("if-none-match") === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": cacheControl,
          Vary: "Cookie, Host",
        },
      });
    }

    const headers = new Headers({
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": cacheControl,
      ETag: etag,
      Vary: "Cookie, Host",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    });

    if (query.download) {
      headers.set("Content-Disposition", `attachment; filename="qr-${safeCode}.svg"`);
    }

    return new NextResponse(svg, { status: 200, headers });
  }

  const { buffer, etag } = await generateCachedQrPng(qrUrl, query.size);

  if (request.headers.get("if-none-match") === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": cacheControl,
        Vary: "Cookie, Host",
      },
    });
  }

  const headers = new Headers({
    "Content-Type": "image/png",
    "Content-Length": String(buffer.byteLength),
    "Cache-Control": cacheControl,
    ETag: etag,
    Vary: "Cookie, Host",
    "X-Content-Type-Options": "nosniff",
  });

  if (query.download) {
    headers.set("Content-Disposition", `attachment; filename="qr-${safeCode}.png"`);
  }

  return new NextResponse(new Uint8Array(buffer), { status: 200, headers });
}
