#!/usr/bin/env node
/**
 * Atölye Asistanı — Canlı Yayın Doğrulama (Smoke Test) Betiği
 *
 * Kullanım:
 *   npm run smoke-test -- https://alanadiniz.com
 *   node scripts/smoke-test-live.mjs http://127.0.0.1:3000
 *
 * Kontrol edilen başlıklar:
 *   - Sağlık uç noktası (/api/health) ve PostgreSQL bağlantısı
 *   - Ana sayfa ve giriş sayfası yanıtı + temel güvenlik başlıkları (CSP, HSTS, XFO, nosniff)
 *   - Özel 404 sayfası ve üretimde geliştirme aracının (/tasarim-sistemi) kapalı olması
 *   - Yetkisiz cron (/api/cron/maintenance-reminders) ve medya (/api/fault-media/...) koruması
 */

const rawBaseUrl = process.argv[2]?.trim();

if (!rawBaseUrl) {
  console.error("Kullanım: node scripts/smoke-test-live.mjs <https://alanadiniz.com>");
  process.exit(1);
}

let parsedBaseUrl;
try {
  parsedBaseUrl = new URL(rawBaseUrl);
  if (parsedBaseUrl.protocol !== "http:" && parsedBaseUrl.protocol !== "https:") {
    throw new Error("Desteklenmeyen protokol");
  }
} catch {
  console.error("HATA: Geçerli bir http:// veya https:// adresi verin.");
  process.exit(1);
}

const baseUrl = parsedBaseUrl.toString().replace(/\/+$/, "");
const isHttps = parsedBaseUrl.protocol === "https:";
const TIMEOUT_MS = 15_000;

/** @type {Array<{ name: string; passed: boolean; detail: string }>} */
const results = [];

function record(name, passed, detail) {
  results.push({ name, passed, detail });
  const icon = passed ? "✓" : "✗";
  console.log(`${icon} ${name}: ${detail}`);
}

async function fetchWithTimeout(path, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${baseUrl}${path}`, {
      redirect: "manual",
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function run() {
  console.log(`\nAtölye Asistanı canlı doğrulama başlatılıyor: ${baseUrl}\n`);

  // 1. Sağlık kontrolü (/api/health)
  try {
    const res = await fetchWithTimeout("/api/health");
    const json = await res.json().catch(() => null);
    const ok = res.status === 200 && json?.status === "ok" && json?.database === "ok";
    record(
      "Sağlık kontrolü (/api/health)",
      ok,
      ok
        ? `HTTP 200, veritabanı=ok, depolama=${json.storageDriver ?? "?"}`
        : `HTTP ${res.status}, yanıt=${JSON.stringify(json)}`
    );
  } catch (error) {
    record("Sağlık kontrolü (/api/health)", false, `İstek başarısız (${error.name})`);
  }

  // 2. Ana sayfa ve güvenlik başlıkları
  try {
    const res = await fetchWithTimeout("/");
    const html = await res.text();
    const hasTitle = html.includes("Atölye Asistanı");
    record(
      "Ana sayfa (/)",
      res.status === 200 && hasTitle,
      `HTTP ${res.status}, başlık doğrulandı=${hasTitle ? "evet" : "hayır"}`
    );

    const requiredHeaders = [
      ["content-security-policy", (v) => v.includes("default-src 'self'") && v.includes("frame-ancestors 'none'")],
      ["x-content-type-options", (v) => v.toLowerCase() === "nosniff"],
      ["x-frame-options", (v) => v.toUpperCase() === "DENY"],
      ["referrer-policy", (v) => v.length > 0],
      ["permissions-policy", (v) => v.includes("camera=(self)") && v.includes("microphone=(self)")],
    ];

    const missingHeaders = [];
    for (const [headerName, predicate] of requiredHeaders) {
      const value = res.headers.get(headerName) ?? "";
      if (!predicate(value)) {
        missingHeaders.push(headerName);
      }
    }

    const poweredBy = res.headers.get("x-powered-by");
    if (poweredBy) {
      missingHeaders.push("x-powered-by-gizli-olmali");
    }

    record(
      "Güvenlik başlıkları (CSP/XFO/nosniff/Permissions-Policy)",
      missingHeaders.length === 0,
      missingHeaders.length === 0 ? "Tüm zorunlu başlıklar mevcut" : `Eksik/hatalı: ${missingHeaders.join(", ")}`
    );

    if (isHttps) {
      const hsts = res.headers.get("strict-transport-security") ?? "";
      const hstsOk = hsts.includes("max-age=");
      record(
        "HTTPS HSTS başlığı",
        hstsOk,
        hstsOk ? hsts : "Strict-Transport-Security başlığı bulunamadı"
      );
    }
  } catch (error) {
    record("Ana sayfa (/)", false, `İstek başarısız (${error.name})`);
  }

  // 3. Giriş sayfası (/giris)
  try {
    const res = await fetchWithTimeout("/giris");
    record("Giriş sayfası (/giris)", res.status === 200, `HTTP ${res.status}`);
  } catch (error) {
    record("Giriş sayfası (/giris)", false, `İstek başarısız (${error.name})`);
  }

  // 4. Özel 404 sayfası
  try {
    const res = await fetchWithTimeout("/olmayan-sayfa-smoke-test");
    record("Özel 404 sayfası", res.status === 404, `HTTP ${res.status}`);
  } catch (error) {
    record("Özel 404 sayfası", false, `İstek başarısız (${error.name})`);
  }

  // 5. Üretimde geliştirme aracının kapalı olması (/tasarim-sistemi)
  try {
    const res = await fetchWithTimeout("/tasarim-sistemi");
    record(
      "Geliştirme vitrini kapalı (/tasarim-sistemi)",
      res.status === 404,
      res.status === 404 ? "HTTP 404 (üretimde kapalı)" : `HTTP ${res.status} (404 bekleniyordu)`
    );
  } catch (error) {
    record("Geliştirme vitrini kapalı (/tasarim-sistemi)", false, `İstek başarısız (${error.name})`);
  }

  // 6. Cron uç noktası yetkisiz istek koruması (GET ve POST)
  for (const method of ["GET", "POST"]) {
    try {
      const res = await fetchWithTimeout("/api/cron/maintenance-reminders", { method });
      const protectedOk = res.status === 401 || res.status === 503;
      record(
        `Cron koruması (${method} yetkisiz)`,
        protectedOk,
        `HTTP ${res.status} (${protectedOk ? "korumalı" : "yetkisiz erişim riski!"})`
      );
    } catch (error) {
      record(`Cron koruması (${method} yetkisiz)`, false, `İstek başarısız (${error.name})`);
    }
  }

  // 7. Özel medya uç noktası oturum koruması
  try {
    const res = await fetchWithTimeout("/api/fault-media/clxxxxxxxxxxxxxxxxxxxxxx");
    const protectedOk = res.status === 401;
    record(
      "Fotoğraf uç noktası oturum koruması",
      protectedOk,
      `HTTP ${res.status} (${protectedOk ? "oturum zorunlu" : "401 bekleniyordu"})`
    );
  } catch (error) {
    record("Fotoğraf uç noktası oturum koruması", false, `İstek başarısız (${error.name})`);
  }

  const failedCount = results.filter((r) => !r.passed).length;
  console.log(`\nSonuç: ${results.length - failedCount}/${results.length} kontrol başarılı.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

run();
