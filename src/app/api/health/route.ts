import { connection, NextResponse } from "next/server";
import { db } from "@/server/db";
import { logger } from "@/server/logger";
import { getActiveStorageDriver } from "@/server/storage";

const HEALTH_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

/**
 * Canlı yayın ve çalışma süresi (uptime) sağlık kontrolü uç noktası.
 * - Uygulama sürecinin ayakta olduğunu ve PostgreSQL bağlantısının yanıt verdiğini doğrular.
 * - Hassas yapılandırma, sürüm veya hata ayrıntısı döndürmez.
 */
export async function GET() {
  await connection();
  const timestamp = new Date().toISOString();

  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        database: "ok",
        storageDriver: getActiveStorageDriver(),
        timestamp,
      },
      { status: 200, headers: HEALTH_HEADERS }
    );
  } catch (error) {
    logger.error("health.database_check_failed", { error });
    return NextResponse.json(
      {
        status: "degraded",
        database: "error",
        timestamp,
      },
      { status: 503, headers: HEALTH_HEADERS }
    );
  }
}
