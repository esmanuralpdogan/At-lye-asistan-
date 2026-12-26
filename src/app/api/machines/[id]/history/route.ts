import { NextResponse, type NextRequest } from "next/server";
import { machineHistoryPageQuerySchema } from "@/lib/validation/machine-history";
import { machineIdSchema } from "@/lib/validation/machines";
import { getMachineTimelinePage } from "@/server/machine-history";
import { getServerSession } from "@/server/session";
import { createTenantDb } from "@/server/tenant-db";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

/**
 * Makine bakım ve arıza zaman çizelgesi sayfalama uç noktası.
 * - Oturum zorunludur; makine kullanıcının işletmesine ait değilse 404 döner (IDOR önlemi).
 * - Tüm arama/filtre ve sayfalama parametreleri Zod ile doğrulanır.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Bu işlemi görüntülemek için oturum açmanız gerekiyor." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { id } = await context.params;
  const parsedId = machineIdSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz makine kimliği." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const sp = request.nextUrl.searchParams;
  const parsedQuery = machineHistoryPageQuerySchema.safeParse({
    q: sp.get("q") ?? undefined,
    tur: sp.get("tur") ?? undefined,
    kategori: sp.get("kategori") ?? undefined,
    donem: sp.get("donem") ?? undefined,
    tekrar: sp.get("tekrar") ?? undefined,
    faultOffset: sp.get("faultOffset") ?? undefined,
    logOffset: sp.get("logOffset") ?? undefined,
    limit: sp.get("limit") ?? undefined,
  });

  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: "Geçersiz geçmiş filtre parametreleri." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const query = parsedQuery.data;

  const tenantDb = createTenantDb(session.user.organizationId);
  const machine = await tenantDb.machine.findUnique({
    where: { id: parsedId.data },
    select: { id: true },
  });

  if (!machine) {
    return NextResponse.json(
      { error: "Makine işletmenizde bulunamadı." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const timeline = await getMachineTimelinePage(tenantDb, machine.id, query);
  return NextResponse.json(timeline, { status: 200, headers: NO_STORE_HEADERS });
}
