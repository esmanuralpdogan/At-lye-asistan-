import { describe, expect, it, vi, beforeEach } from "vitest";
import { FaultStatus, UserRole } from "@/generated/prisma/enums";
import {
  canTransitionFaultStatus,
  getAllowedNextStatuses,
  getTransitionValidationError,
} from "@/lib/fault-workflow";
import {
  hasRole,
  isAdminRole,
  isTechnicianOrAdmin,
  normalizeAllowedRoles,
} from "@/lib/roles";
import {
  checkRateLimit,
  getClientIpFromHeaders,
  resetRateLimitKey,
} from "@/server/rate-limit";

const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const mockForbidden = vi.fn(() => {
  throw new Error("NEXT_FORBIDDEN");
});
const mockGetServerSession = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
  forbidden: () => mockForbidden(),
}));

vi.mock("@/server/session", () => ({
  getServerSession: () => mockGetServerSession(),
}));

import {
  assertRole,
  AuthorizationError,
  requireRole,
} from "@/server/authorization";

function makeSession(role: UserRole) {
  return {
    sessionId: "sess_test_1",
    expiresAt: new Date(Date.now() + 3_600_000),
    user: {
      id: "user_test_1",
      fullName: "Test Kullanıcı",
      email: "test@bartinmetal.demo",
      organizationId: "org_test_1",
      role,
      isActive: true,
    },
    organization: {
      id: "org_test_1",
      name: "Test Atölyesi",
      sector: "Metal İşleme",
    },
  };
}

describe("Rol yardımcıları (src/lib/roles.ts)", () => {
  it("tek rol ve rol listesi için normalizeAllowedRoles doğru çalışır", () => {
    expect(normalizeAllowedRoles(UserRole.ADMIN)).toEqual([UserRole.ADMIN]);
    expect(normalizeAllowedRoles([UserRole.TECHNICIAN, UserRole.ADMIN])).toEqual([
      UserRole.TECHNICIAN,
      UserRole.ADMIN,
    ]);
  });

  it("hasRole tüm rol kombinasyonlarını doğru kontrol eder", () => {
    expect(hasRole(UserRole.ADMIN, UserRole.ADMIN)).toBe(true);
    expect(hasRole(UserRole.OPERATOR, UserRole.ADMIN)).toBe(false);
    expect(
      hasRole(UserRole.TECHNICIAN, [UserRole.TECHNICIAN, UserRole.ADMIN])
    ).toBe(true);
    expect(
      hasRole(UserRole.OPERATOR, [UserRole.TECHNICIAN, UserRole.ADMIN])
    ).toBe(false);
  });

  it("isAdminRole ve isTechnicianOrAdmin yardımcılarını doğrular", () => {
    expect(isAdminRole(UserRole.ADMIN)).toBe(true);
    expect(isAdminRole(UserRole.TECHNICIAN)).toBe(false);
    expect(isAdminRole(UserRole.OPERATOR)).toBe(false);

    expect(isTechnicianOrAdmin(UserRole.ADMIN)).toBe(true);
    expect(isTechnicianOrAdmin(UserRole.TECHNICIAN)).toBe(true);
    expect(isTechnicianOrAdmin(UserRole.OPERATOR)).toBe(false);
  });
});

describe("Sunucu rol doğrulaması (requireRole & assertRole)", () => {
  beforeEach(() => {
    mockRedirect.mockClear();
    mockForbidden.mockClear();
    mockGetServerSession.mockReset();
  });

  it("oturumsuz istekte requireRole varsayılan olarak /giris sayfasına yönlendirir", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);

    await expect(
      requireRole(UserRole.ADMIN, { nextPath: "/panel/yonetim" })
    ).rejects.toThrow("NEXT_REDIRECT:/giris?next=%2Fpanel%2Fyonetim");
    expect(mockRedirect).toHaveBeenCalledWith("/giris?next=%2Fpanel%2Fyonetim");
  });

  it("yetkisiz rolde requireRole varsayılan olarak forbidden() (403) çağırır", async () => {
    mockGetServerSession.mockResolvedValueOnce(makeSession(UserRole.OPERATOR));

    await expect(requireRole(UserRole.ADMIN)).rejects.toThrow("NEXT_FORBIDDEN");
    expect(mockForbidden).toHaveBeenCalledTimes(1);
  });

  it("oturumsuz istekte assertRole 401 AuthorizationError fırlatır", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);

    await expect(assertRole(UserRole.ADMIN)).rejects.toMatchObject({
      name: "AuthorizationError",
      code: "UNAUTHENTICATED",
      statusCode: 401,
    });
  });

  it("yetkisiz rolde assertRole 403 AuthorizationError fırlatır", async () => {
    mockGetServerSession.mockResolvedValueOnce(makeSession(UserRole.TECHNICIAN));

    try {
      await assertRole(UserRole.ADMIN);
      expect.unreachable("AuthorizationError bekleniyordu");
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      expect((error as AuthorizationError).code).toBe("FORBIDDEN");
      expect((error as AuthorizationError).statusCode).toBe(403);
    }
  });

  it("yetkili rolde aktif oturumu döndürür", async () => {
    const adminSession = makeSession(UserRole.ADMIN);
    mockGetServerSession.mockResolvedValueOnce(adminSession);

    const session = await assertRole([UserRole.TECHNICIAN, UserRole.ADMIN]);
    expect(session.user.role).toBe(UserRole.ADMIN);
    expect(session.user.organizationId).toBe("org_test_1");
  });
});

describe("Arıza durum geçiş kuralları (fault-workflow)", () => {
  it("sıralı ileri geçişlere izin verir", () => {
    expect(canTransitionFaultStatus(FaultStatus.OPEN, FaultStatus.INVESTIGATING)).toBe(true);
    expect(canTransitionFaultStatus(FaultStatus.INVESTIGATING, FaultStatus.IN_PROGRESS)).toBe(true);
    expect(canTransitionFaultStatus(FaultStatus.IN_PROGRESS, FaultStatus.RESOLVED)).toBe(true);
    expect(canTransitionFaultStatus(FaultStatus.RESOLVED, FaultStatus.CLOSED)).toBe(true);
  });

  it("kontrollü geri almalara izin verir", () => {
    expect(canTransitionFaultStatus(FaultStatus.IN_PROGRESS, FaultStatus.INVESTIGATING)).toBe(true);
    expect(canTransitionFaultStatus(FaultStatus.RESOLVED, FaultStatus.IN_PROGRESS)).toBe(true);
  });

  it("adım atlamayı ve kapalı arızayı yeniden açmayı engeller", () => {
    expect(canTransitionFaultStatus(FaultStatus.OPEN, FaultStatus.RESOLVED)).toBe(false);
    expect(canTransitionFaultStatus(FaultStatus.OPEN, FaultStatus.CLOSED)).toBe(false);
    expect(canTransitionFaultStatus(FaultStatus.INVESTIGATING, FaultStatus.CLOSED)).toBe(false);
    expect(canTransitionFaultStatus(FaultStatus.CLOSED, FaultStatus.OPEN)).toBe(false);
    expect(canTransitionFaultStatus(FaultStatus.CLOSED, FaultStatus.IN_PROGRESS)).toBe(false);
    expect(getAllowedNextStatuses(FaultStatus.CLOSED)).toEqual([]);
  });

  it("geçersiz geçişler için açıklayıcı Türkçe hata mesajı döner", () => {
    expect(getTransitionValidationError(FaultStatus.CLOSED, FaultStatus.OPEN)).toContain(
      "Kapatılmış bir arızanın durumu değiştirilemez"
    );
    expect(getTransitionValidationError(FaultStatus.OPEN, FaultStatus.OPEN)).toContain(
      'Arıza zaten "Açık" durumunda'
    );
    expect(getTransitionValidationError(FaultStatus.OPEN, FaultStatus.CLOSED)).toContain(
      "Geçerli sonraki adım"
    );
  });
});

describe("Hız sınırı ve istemci IP tespiti (rate-limit)", () => {
  it("belirlenen limite kadar izin verir, aşımda reddeder ve sıfırlanabilir", () => {
    const key = `unit-test-rl:${Date.now()}`;
    resetRateLimitKey(key);

    const r1 = checkRateLimit(key, { max: 2, windowMs: 60_000 });
    const r2 = checkRateLimit(key, { max: 2, windowMs: 60_000 });
    const r3 = checkRateLimit(key, { max: 2, windowMs: 60_000 });

    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);

    resetRateLimitKey(key);
    const r4 = checkRateLimit(key, { max: 2, windowMs: 60_000 });
    expect(r4.allowed).toBe(true);
  });

  it("x-forwarded-for ve x-real-ip başlıklarından IP çıkarır", () => {
    const h1 = new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" });
    expect(getClientIpFromHeaders(h1)).toBe("203.0.113.10");

    const h2 = new Headers({ "x-real-ip": "198.51.100.7" });
    expect(getClientIpFromHeaders(h2)).toBe("198.51.100.7");

    const h3 = new Headers();
    expect(getClientIpFromHeaders(h3)).toBe("127.0.0.1");
  });
});
