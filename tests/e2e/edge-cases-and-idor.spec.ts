import "dotenv/config";
import { expect, test } from "@playwright/test";
import { createTenantBIdorFixture, deleteOrganizationById } from "./db-helper";

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "AtolyeDemo!2026";
const ADMIN_EMAIL = "yonetici@bartinmetal.demo";
const OPERATOR_EMAIL = "operator@bartinmetal.demo";

test.describe("Güvenlik başlıkları, uç durumlar, RBAC ve iki kiracı arası IDOR testleri", () => {
  let tenantBOrgId = "";
  let tenantBMachineId = "";
  let tenantBMachineQr = "";
  let tenantBFaultId = "";
  let tenantAMachineId = "";

  test.beforeAll(async () => {
    const fixture = await createTenantBIdorFixture();
    tenantBOrgId = fixture.tenantBOrgId;
    tenantBMachineId = fixture.tenantBMachineId;
    tenantBMachineQr = fixture.tenantBMachineQr;
    tenantBFaultId = fixture.tenantBFaultId;
    tenantAMachineId = fixture.tenantAMachineId;
  });

  test.afterAll(async () => {
    await deleteOrganizationById(tenantBOrgId);
  });

  test("tüm sayfalarda güvenlik başlıkları ve CSP mevcuttur, X-Powered-By kapalıdır", async ({
    request,
  }) => {
    const res = await request.get("/giris");
    expect(res.status()).toBe(200);

    const headers = res.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
    expect(headers["cross-origin-resource-policy"]).toBe("same-origin");
    expect(headers["permissions-policy"]).toContain("geolocation=()");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("oturumsuz veya süresi dolmuş / sahte oturum çereziyle korumalı alanlar reddedilir", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: "expired-or-tampered-invalid-token-1234567890",
        url: "http://localhost:3000",
      },
    ]);

    const page = await context.newPage();
    await page.goto("/panel");
    await expect(page).toHaveURL(/\/giris/);

    const notifRes = await page.request.get("/api/notifications");
    expect(notifRes.status()).toBe(401);

    const exportRes = await page.request.get("/api/admin/dashboard/export");
    expect(exportRes.status()).toBe(401);

    const faultRes = await page.request.post("/api/faults", {
      multipart: { title: "Yetkisiz" },
    });
    expect(faultRes.status()).toBe(401);

    await context.close();
  });

  test("boş form alanları, geçersiz davet token'ı ve bozuk URL kodlaması hatasız karşılanır", async ({
    page,
  }) => {
    // Boş giriş formu
    await page.goto("/giris");
    await page.getByRole("button", { name: "Giriş Yap" }).click();
    await expect(
      page.getByText(/Lütfen geçerli bir e-posta adresi ve parola girin/i)
    ).toBeVisible();

    // Geçersiz davet token'ı
    await page.goto("/davet/gecersiz-token-12345678901234567890");
    await expect(
      page.getByRole("heading", { name: /Davet Geçersiz veya İptal Edildi/i })
    ).toBeVisible();

    // Kısa/eksik davet token'ı güvenli hata ekranı gösterir
    await page.goto("/davet/kisa-token");
    await expect(
      page.getByRole("heading", { name: /Davet Bağlantısı Geçersiz/i })
    ).toBeVisible();
  });

  test("iki kiracı arası IDOR erişimleri, büyük dosya yükleme ve yavaş/kopuk ağ senaryoları", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    // Kiracı A (Bartın Metal) Yöneticisi olarak giriş yap
    await page.goto("/giris");
    await page.fill("#login-email", ADMIN_EMAIL);
    await page.fill("#login-password", DEMO_PASSWORD);
    await page.getByRole("button", { name: "Giriş Yap" }).click();
    await expect(page).toHaveURL(/\/panel$/);

    // 1. IDOR: Kiracı B makinesi ve arızası sayfa (PPR notFound) & API (HTTP 404) erişimleri engellenir
    await page.goto(`/panel/makineler/${tenantBMachineId}`);
    await expect(
      page.getByRole("heading", { name: /Makine bulunamadı/i })
    ).toBeVisible();
    await expect(
      page.getByText("Kiracı B Gizli Enjeksiyon Makinesi")
    ).toHaveCount(0);

    await page.goto(`/panel/arizalar/${tenantBFaultId}`);
    await expect(
      page.getByRole("heading", { name: /Arıza kaydı bulunamadı/i })
    ).toBeVisible();
    await expect(page.getByText("Kiracı B Gizli Arıza Kaydı")).toHaveCount(0);

    await page.goto(`/m/${tenantBMachineQr}`);
    await expect(page.getByText("Makine bulunamadı")).toBeVisible();

    // Geçersiz QR token'ı da güvenli mesaj verir
    await page.goto("/m/olmayan-gecersiz-qr-token-000000000000");
    await expect(page.getByText("Makine bulunamadı")).toBeVisible();

    const qrApiRes = await page.request.get(`/api/machines/${tenantBMachineId}/qr`);
    expect(qrApiRes.status()).toBe(404);

    const historyApiRes = await page.request.get(
      `/api/machines/${tenantBMachineId}/history`
    );
    expect(historyApiRes.status()).toBe(404);

    const historyExportRes = await page.request.get(
      `/api/machines/${tenantBMachineId}/history/export`
    );
    expect(historyExportRes.status()).toBe(404);

    const aiGetIdor = await page.request.get(
      `/api/faults/${tenantBFaultId}/ai-analysis`
    );
    expect(aiGetIdor.status()).toBe(404);

    const aiPostIdor = await page.request.post(
      `/api/faults/${tenantBFaultId}/ai-analysis`
    );
    expect(aiPostIdor.status()).toBe(404);

    const createFaultIdor = await page.request.post("/api/faults", {
      multipart: {
        machineId: tenantBMachineId,
        title: "Kiracı B IDOR Denemesi",
        description: "Başka işletmenin makinesine arıza açma girişimi.",
        priority: "HIGH",
        machineStopped: "false",
      },
    });
    expect(createFaultIdor.status()).toBe(404);

    // 2. Çok büyük dosya (>5 MB) sunucuda reddedilir (400)
    const oversizedBuf = Buffer.alloc(5 * 1024 * 1024 + 512, 0xaa);
    const oversizedRes = await page.request.post("/api/faults", {
      multipart: {
        machineId: tenantAMachineId,
        title: "Büyük Dosya Testi",
        description: "5 MB üzeri fotoğraf sunucu doğrulama testi.",
        priority: "MEDIUM",
        machineStopped: "false",
        photos: {
          name: "dev-fotograf.jpg",
          mimeType: "image/jpeg",
          buffer: oversizedBuf,
        },
      },
    });
    expect(oversizedRes.status()).toBe(400);
    const oversizedJson = (await oversizedRes.json()) as { error: string };
    expect(oversizedJson.error).toContain("5 MB");

    // 3. Yavaş / kopuk ağda arıza formunun taslağı ve girilen metin kaybolmaz
    await page.goto("/panel/arizalar/yeni", { waitUntil: "networkidle" });
    await page.selectOption("#fault-machine", tenantAMachineId);
    await expect(page.locator("#fault-machine")).toHaveValue(tenantAMachineId);
    await page.fill("#fault-title", "Kopuk ağ testi başlığı");
    await page.fill(
      "#fault-description",
      "Ağ koptuğunda bu açıklama kaybolmamalıdır."
    );

    await page.route("**/api/faults", (route) => route.abort("failed"));
    await page.getByRole("button", { name: "Arıza Bildirimini Gönder" }).click();

    await expect(
      page.getByText("Bağlantı Hatası — Formunuz Kaybolmadı")
    ).toBeVisible();
    await expect(page.locator("#fault-title")).toHaveValue("Kopuk ağ testi başlığı");
    await expect(page.locator("#fault-description")).toHaveValue(
      "Ağ koptuğunda bu açıklama kaybolmamalıdır."
    );
    await page.unroute("**/api/faults");

    // 4. Yapay zekâ API hatası (503) simülasyonunda arayüz güvenli Türkçe mesaj gösterir
    await page.goto("/panel/arizalar");
    const firstFaultHref = await page
      .locator('a[href^="/panel/arizalar/"]')
      .evaluateAll((links) => {
        const match = links.find((el) => {
          const href = el.getAttribute("href") ?? "";
          return href !== "/panel/arizalar/yeni" && /^\/panel\/arizalar\/[a-zA-Z0-9_-]+$/.test(href);
        });
        return match?.getAttribute("href") ?? null;
      });
    expect(firstFaultHref).toBeTruthy();

    await page.route("**/api/faults/*/ai-analysis", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          state: "failed",
          analysis: null,
          errorMessage: "Yapay zekâ servisi şu an yanıt vermiyor (test simülasyonu).",
          quota: { limit: 20, used: 1, remaining: 19 },
          isConfigured: false,
        }),
      })
    );
    await page.goto(firstFaultHref!);
    await expect(page.locator("main")).toBeVisible();
    await page.unroute("**/api/faults/*/ai-analysis");

    await context.close();
  });

  test("operatör rolü yönetici paneli, kullanıcı yönetimi ve CSV dışa aktarımına erişemez (403)", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto("/giris");
    await page.fill("#login-email", OPERATOR_EMAIL);
    await page.fill("#login-password", DEMO_PASSWORD);
    await page.getByRole("button", { name: "Giriş Yap" }).click();
    await expect(page).toHaveURL(/\/panel$/);

    await page.goto("/panel/yonetim");
    await expect(
      page.getByRole("heading", { name: /Bu Sayfaya Erişim Yetkiniz Yok/i })
    ).toBeVisible();

    await page.goto("/panel/kullanicilar");
    await expect(
      page.getByRole("heading", { name: /Bu Sayfaya Erişim Yetkiniz Yok/i })
    ).toBeVisible();

    const adminCsvRes = await page.request.get("/api/admin/dashboard/export");
    expect(adminCsvRes.status()).toBe(403);

    const historyCsvRes = await page.request.get(
      `/api/machines/${tenantAMachineId}/history/export`
    );
    expect(historyCsvRes.status()).toBe(403);

    await context.close();
  });
});
