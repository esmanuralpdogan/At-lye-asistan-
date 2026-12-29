import { after, NextResponse, type NextRequest } from "next/server";
import { faultIdSchema } from "@/lib/validation/faults";
import {
  getFaultAiAnalysisByFaultId,
  getFaultAiAnalysisState,
  getUserAiDailyQuota,
  isClaudeApiConfigured,
  markAiAnalysisPending,
  runFaultAiAnalysis,
} from "@/server/ai-analysis";
import { isSameOriginMutationRequest } from "@/server/app-url";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { getServerSession } from "@/server/session";
import { createTenantDb } from "@/server/tenant-db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export const maxDuration = 60;

/**
 * Arızanın yapay zekâ analiz durumunu ve varsa kaydedilmiş sonucunu döner.
 * - Oturum ve kiracı izolasyonu zorunludur (IDOR önlemi).
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Bu işlemi görüntülemek için oturum açmanız gerekiyor." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { id: rawId } = await context.params;
  const parsedId = faultIdSchema.safeParse(rawId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz arıza kimliği." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const organizationId = session.user.organizationId;
  const tenantDb = createTenantDb(organizationId);

  const fault = await tenantDb.fault.findUnique({
    where: { id: parsedId.data },
    select: { id: true },
  });

  if (!fault) {
    return NextResponse.json(
      { error: "Arıza kaydı işletmenizde bulunamadı." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const state = await getFaultAiAnalysisState(
    tenantDb,
    organizationId,
    fault.id,
    session.user.id
  );

  return NextResponse.json(state, { status: 200, headers: NO_STORE_HEADERS });
}

/**
 * Henüz yapay zekâ analizi üretilmemiş (veya önceki denemesi başarısız olmuş)
 * bir arıza için arka planda Claude analizini başlatır.
 *
 * - Aynı arıza için mevcut analiz varsa asla tekrar çağrı yapmaz (200 ile mevcut sonucu döner).
 * - Kullanıcı başına günlük analiz limiti uygulanır (maliyet koruması).
 * - Analiz `after()` ile arka planda çalışır; HTTP yanıtı beklemeden 202 döner.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  if (!isSameOriginMutationRequest(request)) {
    return NextResponse.json(
      { error: "Geçersiz istek kaynağı." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Analiz başlatmak için oturum açmanız gerekiyor." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { id: rawId } = await context.params;
  const parsedId = faultIdSchema.safeParse(rawId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz arıza kimliği." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const organizationId = session.user.organizationId;
  const userId = session.user.id;
  const tenantDb = createTenantDb(organizationId);

  const fault = await tenantDb.fault.findUnique({
    where: { id: parsedId.data },
    select: { id: true },
  });

  if (!fault) {
    return NextResponse.json(
      { error: "Arıza kaydı işletmenizde bulunamadı." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  // Aynı arıza için mevcut analiz varsa asla tekrar analiz yapma
  const existingAnalysis = await getFaultAiAnalysisByFaultId(tenantDb, fault.id);
  const quota = await getUserAiDailyQuota(tenantDb, organizationId, userId);

  if (existingAnalysis) {
    return NextResponse.json(
      {
        state: "completed" as const,
        analysis: existingAnalysis,
        errorMessage: null,
        quota,
        isConfigured: isClaudeApiConfigured(),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  // Kısa süreli tekrar tıklama hız sınırı
  const burstCheck = await checkPersistentRateLimit(
    `ai-trigger:${organizationId}:${userId}`,
    {
      max: 10,
      windowMs: 60 * 1000,
    }
  );

  if (!burstCheck.allowed) {
    return NextResponse.json(
      {
        error: "Çok hızlı art arda analiz isteği gönderildi. Lütfen kısa bir süre bekleyin.",
        quota,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(burstCheck.retryAfterSeconds),
        },
      }
    );
  }

  // Günlük maliyet koruması limiti kontrolü
  if (quota.remaining <= 0) {
    return NextResponse.json(
      {
        state: "rate_limited" as const,
        analysis: null,
        errorMessage: `Günlük yapay zekâ analiz limitinize (${quota.limit}/${quota.limit}) ulaştınız. Arıza kaydınız güvende; yarın tekrar analiz yapabilirsiniz.`,
        quota,
        isConfigured: isClaudeApiConfigured(),
      },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  // Zaten analiz devam ediyorsa yeni iş başlatma
  const currentState = await getFaultAiAnalysisState(
    tenantDb,
    organizationId,
    fault.id,
    userId
  );
  if (currentState.state === "analyzing") {
    return NextResponse.json(currentState, { status: 202, headers: NO_STORE_HEADERS });
  }

  if (!isClaudeApiConfigured()) {
    return NextResponse.json(
      {
        state: "failed" as const,
        analysis: null,
        errorMessage:
          "Yapay zekâ servisi henüz etkinleştirilmemiş. Yönetici bağlantıyı tamamladıktan sonra analizi yeniden başlatabilirsiniz.",
        quota,
        isConfigured: false,
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const acquired = await markAiAnalysisPending(organizationId, fault.id);
  if (acquired) {
    after(async () => {
      await runFaultAiAnalysis({
        organizationId,
        faultId: fault.id,
        requestedByUserId: userId,
        lockAlreadyAcquired: true,
      });
    });
  }

  return NextResponse.json(
    {
      state: "analyzing" as const,
      analysis: null,
      errorMessage: null,
      quota,
      isConfigured: true,
    },
    { status: 202, headers: NO_STORE_HEADERS }
  );
}
