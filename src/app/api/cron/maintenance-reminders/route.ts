import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { cronMaintenanceTriggerSchema } from "@/lib/validation/notifications";
import { logger } from "@/server/logger";
import { runDailyMaintenanceRemindersJob } from "@/server/maintenance-reminders";
import { checkPersistentRateLimit, getClientIpFromHeaders } from "@/server/rate-limit";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function sha256Buffer(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function isSecretValid(provided: string, expected: string): boolean {
  if (!provided || !expected) {
    return false;
  }
  return timingSafeEqual(sha256Buffer(provided), sha256Buffer(expected));
}

function extractProvidedSecret(request: NextRequest): string {
  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    if (match?.[1]) {
      return match[1].trim();
    }
  }

  const customHeader = request.headers.get("x-cron-secret")?.trim();
  if (customHeader) {
    return customHeader;
  }

  return "";
}

export const maxDuration = 60;

/**
 * Günlük periyodik bakım hatırlatma zamanlanmış görev (cron) işleyicisi.
 *
 * Güvenlik:
 * - `CRON_SECRET` ortam değişkeniyle (`Authorization: Bearer ...` veya `x-cron-secret`)
 *   sabit zamanlı (timing-safe) doğrulama yapar.
 * - `CRON_SECRET` tanımlı değilse kapalı (fail-closed) davranır ve 503 döndürür.
 * - IP başına hız sınırı uygular.
 * - `POST` (Ubuntu/VPS crontab ve isteğe bağlı JSON `{ dryRun }`) ile
 *   `GET` (Vercel Cron Jobs standart çağrısı) yöntemlerinin ikisini de güvenle destekler.
 */
async function handleCronMaintenanceTrigger(
  request: NextRequest,
  options: { allowJsonBody: boolean }
) {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret || expectedSecret.length < 32) {
    return NextResponse.json(
      { error: "Zamanlanmış görev gizli anahtarı (CRON_SECRET) sunucuda yapılandırılmadı." },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const clientIp = getClientIpFromHeaders(request.headers);
  const rateCheck = await checkPersistentRateLimit(`cron-maintenance:${clientIp}`, {
    max: 15,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Çok fazla istek yapıldı. Lütfen daha sonra tekrar deneyin." },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  const providedSecret = extractProvidedSecret(request);
  if (!isSecretValid(providedSecret, expectedSecret)) {
    return NextResponse.json(
      { error: "Yetkisiz zamanlanmış görev isteği." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let bodyInput: unknown = {};
  if (options.allowJsonBody) {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        const text = await request.text();
        if (text.trim().length > 0) {
          bodyInput = JSON.parse(text);
        }
      } catch {
        return NextResponse.json(
          { error: "Geçersiz JSON istek gövdesi." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }
  } else {
    const dryRunParam = request.nextUrl.searchParams.get("dryRun");
    if (dryRunParam === "true" || dryRunParam === "1") {
      bodyInput = { dryRun: true };
    }
  }

  const parsedBody = cronMaintenanceTriggerSchema.safeParse(bodyInput);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Geçersiz zamanlanmış görev parametreleri." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const result = await runDailyMaintenanceRemindersJob({
      dryRun: parsedBody.data.dryRun,
    });
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    logger.error("cron.maintenance_reminders_failed", { error });
    return NextResponse.json(
      { error: "Periyodik bakım hatırlatma görevi çalıştırılırken bir hata oluştu." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  return handleCronMaintenanceTrigger(request, { allowJsonBody: true });
}

export async function GET(request: NextRequest) {
  return handleCronMaintenanceTrigger(request, { allowJsonBody: false });
}
