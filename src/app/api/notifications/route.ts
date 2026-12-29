import { NextResponse, type NextRequest } from "next/server";
import {
  notificationListQuerySchema,
  notificationPatchBodySchema,
} from "@/lib/validation/notifications";
import { isSameOriginMutationRequest } from "@/server/app-url";
import { getNotificationBellData } from "@/server/notifications";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { getServerSession } from "@/server/session";
import { createTenantDb } from "@/server/tenant-db";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Bildirimleri görüntülemek için oturum açmanız gerekiyor." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsedQuery = notificationListQuerySchema.safeParse({
    limit: sp.get("limit") ?? "10",
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "Geçersiz bildirim listesi parametreleri." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  const query = parsedQuery.data;

  const tenantDb = createTenantDb(session.user.organizationId);
  const bellData = await getNotificationBellData(tenantDb, session.user.id, query.limit);

  return NextResponse.json(bellData, { status: 200, headers: NO_STORE_HEADERS });
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginMutationRequest(request)) {
    return NextResponse.json(
      { error: "Geçersiz istek kaynağı." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Bu işlem için oturum açmanız gerekiyor." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const rateCheck = await checkPersistentRateLimit(
    `notif-api-patch:${session.user.organizationId}:${session.user.id}`,
    { max: 120, windowMs: 15 * 60 * 1000 }
  );
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { error: "Çok fazla bildirim güncelleme isteği yapıldı." },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rateCheck.retryAfterSeconds),
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek gövdesi." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = notificationPatchBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz bildirim güncelleme isteği." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const tenantDb = createTenantDb(session.user.organizationId);
  const now = new Date();

  if (parsed.data.action === "mark_all_read") {
    await tenantDb.notification.updateMany({
      where: {
        userId: session.user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });
  } else {
    await tenantDb.notification.updateMany({
      where: {
        id: parsed.data.notificationId,
        userId: session.user.id,
        isRead: false,
      },
      data: {
        isRead: true,
        readAt: now,
      },
    });
  }

  const unreadCount = await tenantDb.notification.count({
    where: {
      userId: session.user.id,
      isRead: false,
    },
  });

  return NextResponse.json({ unreadCount }, { status: 200, headers: NO_STORE_HEADERS });
}
