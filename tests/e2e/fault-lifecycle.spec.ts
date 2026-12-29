import "dotenv/config";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { deleteFaultsByIds } from "./db-helper";

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "AtolyeDemo!2026";
const TECH_EMAIL = "teknisyen@bartinmetal.demo";
const OPERATOR_EMAIL = "operator@bartinmetal.demo";

test.describe("Uçtan uca arıza yaşam döngüsü (Giriş -> Bildir -> Analiz -> Çöz -> Kapat)", () => {
  const createdFaultIds: string[] = [];

  test.afterAll(async () => {
    await deleteFaultsByIds(createdFaultIds);
  });

  test("operatör arıza bildirir, teknisyen analiz eder, çözer ve kapatır", async ({
    browser,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-6);
    const faultTitle = `E2E Test Arızası #${uniqueSuffix}`;
    const faultDescription =
      "E2E testi kapsamında bildirilen kompresör basınç dalgalanması ve anormal çalışma sesi.";

    // 1. Operatör girişi ve fotoğraf ekli arıza bildirimi
    const operatorContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const operatorPage = await operatorContext.newPage();

    await operatorPage.goto("/giris");
    await operatorPage.fill("#login-email", OPERATOR_EMAIL);
    await operatorPage.fill("#login-password", DEMO_PASSWORD);
    await operatorPage.getByRole("button", { name: "Giriş Yap" }).click();
    await expect(operatorPage).toHaveURL(/\/panel$/);

    await operatorPage.goto("/panel/arizalar/yeni", { waitUntil: "networkidle" });
    await expect(operatorPage.locator("#fault-machine")).toBeVisible();

    // KMP-05 (Vidalı Hava Kompresörü) makinesini seç (demo verisini bozmamak için)
    const machineOption = await operatorPage
      .locator("#fault-machine option")
      .evaluateAll((options) => {
        const match =
          options.find((opt) => opt.textContent?.includes("KMP-05")) ??
          options.find((opt) => (opt as HTMLOptionElement).value.length > 0);
        return match ? (match as HTMLOptionElement).value : "";
      });
    expect(machineOption).toBeTruthy();

    await operatorPage.selectOption("#fault-machine", machineOption);
    await expect(operatorPage.locator("#fault-machine")).toHaveValue(machineOption);
    await operatorPage.fill("#fault-title", faultTitle);
    await operatorPage.fill("#fault-description", faultDescription);

    // Gerçek küçük PNG fotoğraf ekle
    const pngBuffer = await sharp({
      create: {
        width: 320,
        height: 240,
        channels: 3,
        background: { r: 29, g: 78, b: 216 },
      },
    })
      .png()
      .toBuffer();

    const fileInput = operatorPage.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: "kompresor-e2e.png",
      mimeType: "image/png",
      buffer: pngBuffer,
    });

    await operatorPage
      .getByRole("button", { name: "Arıza Bildirimini Gönder" })
      .click();

    await expect(
      operatorPage.getByText("Arıza bildiriminiz başarıyla oluşturuldu")
    ).toBeVisible({ timeout: 20_000 });

    const detailLink = operatorPage.getByRole("link", {
      name: "Arıza Detayını Görüntüle",
    });
    const detailHref = await detailLink.getAttribute("href");
    expect(detailHref).toMatch(/^\/panel\/arizalar\/[a-zA-Z0-9_-]+$/);

    const faultId = detailHref!.split("/").pop()!;
    createdFaultIds.push(faultId);

    await detailLink.click();
    await expect(operatorPage).toHaveURL(new RegExp(`/panel/arizalar/${faultId}$`));
    await expect(operatorPage.getByRole("heading", { name: faultTitle })).toBeVisible();

    // Yapay zekâ analiz kartı görünür ve güvenli durum gösterir
    await expect(
      operatorPage.getByText(/Yapay Zekâ/i).first()
    ).toBeVisible();

    await operatorContext.close();

    // 2. Teknisyen girişi: doğrudan Teknisyen İş Kuyruğuna düşer, havuzda yeni arızayı ve bildirimi görür
    const techContext = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    const techPage = await techContext.newPage();

    await techPage.goto("/giris");
    await techPage.fill("#login-email", TECH_EMAIL);
    await techPage.fill("#login-password", DEMO_PASSWORD);
    await techPage.getByRole("button", { name: "Giriş Yap" }).click();
    await expect(techPage).toHaveURL(/\/panel\/islerim$/);

    // Operatörün girdiği arıza otomatik olarak Gelen Yeni Arızalar (Havuz) sekmesine düşmüş olmalı
    await techPage.goto("/panel/islerim?durum=havuz");
    await expect(techPage.getByText(faultTitle)).toBeVisible({ timeout: 15_000 });

    // Teknisyen için otomatik FAULT_CREATED uygulama içi bildirimi oluşmuş olmalı
    const notifRes = await techPage.request.get("/api/notifications?limit=10");
    expect(notifRes.status()).toBe(200);
    const notifPayload = (await notifRes.json()) as {
      items: Array<{ type: string; faultId: string | null }>;
    };
    expect(
      notifPayload.items.some(
        (item) => item.type === "FAULT_CREATED" && item.faultId === faultId
      )
    ).toBe(true);

    await techPage.goto(`/panel/arizalar/${faultId}`);
    await expect(techPage.getByRole("heading", { name: faultTitle })).toBeVisible();

    // AI analizi API durum kontrolü (200 JSON)
    const aiGetRes = await techPage.request.get(
      `/api/faults/${faultId}/ai-analysis`
    );
    expect(aiGetRes.status()).toBe(200);
    const aiPayload = (await aiGetRes.json()) as { state: string };
    expect(["completed", "analyzing", "failed", "rate_limited", "idle"]).toContain(
      aiPayload.state
    );

    // Adım 1: Açık -> İnceleniyor
    await techPage.fill("#fault-status-note", "Kompresör hattı incelemeye alındı.");
    await techPage.getByRole("button", { name: "İncelemeye Al" }).click();
    await expect(
      techPage.getByRole("button", { name: "Çözüme Başla" })
    ).toBeVisible({ timeout: 15_000 });

    // Adım 2: İnceleniyor -> Çözülüyor
    await techPage.getByRole("button", { name: "Çözüme Başla" }).click();
    await expect(
      techPage.getByRole("button", { name: "Çözümü Kaydet ve Çözüldü İşaretle" })
    ).toBeVisible({ timeout: 15_000 });

    // Adım 3: Çözüm kaydı doldur ve Çözüldü olarak işaretle
    await techPage.fill(
      "#resolution-summary",
      "Tahliye valfi contası yenilendi ve basınç 7.5 bar olarak doğrulandı"
    );
    await techPage.fill("#resolution-parts", "1 adet valf diyafram contası");
    await techPage.fill("#resolution-labor-minutes", "35");
    await techPage
      .getByRole("button", { name: "Çözümü Kaydet ve Çözüldü İşaretle" })
      .click();

    await expect(
      techPage.getByRole("button", { name: "Arızayı Kapat" })
    ).toBeVisible({ timeout: 15_000 });

    // Adım 4: Çözüldü -> Kapalı (onay penceresi ile)
    await techPage.getByRole("button", { name: "Arızayı Kapat" }).click();
    await expect(
      techPage.getByText("Arızayı kapatmak istediğinize emin misiniz?")
    ).toBeVisible();
    await techPage.getByRole("button", { name: "Evet, Arızayı Kapat" }).click();

    await expect(
      techPage.getByText(/Kapatılmış arızaların durumu değiştirilemez/i)
    ).toBeVisible({ timeout: 15_000 });

    await techContext.close();
  });
});
