# Faz 15 Test, Güvenlik ve Performans Sertleştirme Raporu

**Tarih:** 25 Aralık 2026  
**Kapsam:** Birim testleri (Vitest), uçtan uca testler (Playwright), uç durum denemeleri, iki kiracı arası IDOR doğrulaması, güvenlik başlıkları/CSP, yazma hız sınırları, `npm audit`, OWASP Top 10 kontrolü, bundle analizi ve mobil Lighthouse ölçümleri.

---

## 1. Test Özeti

| Test Katmanı | Araç | Kapsam | Sonuç |
|---|---|---|---|
| Birim ve izolasyon testleri | Vitest `5.1.2` | Yetki/rol/durum akışı/hız sınırı, maliyet hesabı, Zod doğrulamaları, CSV formül koruması, `createTenantDb` kiracı izolasyonu, dosya depolama ve görsel yükleme güvenliği | **44 / 44 geçti** (4 dosya, ~3.7 sn) |
| Uçtan uca (E2E) + uç durum + IDOR | Playwright `1.66.1` (Chrome) | Operatör girişi -> fotoğraflı arıza bildirimi -> AI durum kontrolü -> teknisyen inceleme/çözüm/kapatma yaşam döngüsü; güvenlik başlıkları, süresi dolmuş oturum, boş form, geçersiz token, >5 MB dosya, kopuk ağ, AI 503 hatası, iki kiracı IDOR, operatör RBAC (403) | **6 / 6 geçti** (~24 sn, production `next start` + PostgreSQL üzerinde) |
| Bağımlılık güvenlik taraması | `npm audit` | Tüm `dependencies` ve `devDependencies` | **0 açık** (`found 0 vulnerabilities`) |
| Statik analiz ve derleme | ESLint 10 + TypeScript 5 + Next.js 16.5.1 | `npm run lint` ve `npm run build` | **0 hata, 0 uyarı** |

### Eklenen Test Dosyaları
- `vitest.config.mts` — Vitest yapılandırması (`@/` yolu ve Node ortamı)
- `playwright.config.ts` — Playwright yapılandırması (yerel Chrome kanalı, `next start` web sunucusu, `tr-TR` / `Europe/Istanbul`)
- `tests/unit/authorization.test.ts` — Rol yardımcıları, `requireRole` / `assertRole` (401/403), arıza durum geçiş kuralları ve hız sınırı testleri (14 test)
- `tests/unit/cost-calculation.test.ts` — Duruş süresi, makine/işletme saatlik maliyet önceliği, tahmini duruş ve parça toplam maliyet hesaplama testleri (7 test)
- `tests/unit/validation.test.ts` — Kimlik doğrulama, açık yönlendirme (`sanitizeRedirectPath`), makine, arıza, çözüm, AI çıktı/güvenlik uyarısı, bakım planı, yönetici paneli tarih aralığı, davet, bildirim, QR ve CSV formül koruması testleri (14 test)
- `tests/unit/tenant-isolation.test.ts` — `createTenantDb` IDOR/enjeksiyon engelleme, `Account`/`Verification` blokajı, `resolveSafeStoragePath` path traversal engeli, >5 MB / EXE / SVG / sahte MIME reddi ve EXIF silme testleri (9 test)
- `tests/e2e/fault-lifecycle.spec.ts` — Operatör -> Teknisyen tam arıza yaşam döngüsü E2E testi
- `tests/e2e/edge-cases-and-idor.spec.ts` — Güvenlik başlıkları, süresi dolmuş oturum, boş formlar, geçersiz token, büyük dosya, kopuk ağ, AI hatası, iki kiracı arası IDOR ve RBAC 403 testleri

---

## 2. Tespit Edilen Bulgular ve Uygulanan Düzeltmeler

| # | Alan | Bulgu | Önem | Uygulanan Düzeltme |
|---|---|---|---|---|
| 1 | İş mantığı / QR | `updateMachineAction` (`src/server/actions/machines.ts`) her makine düzenlemesinde `qrToken: generateMachineQrToken()` çağırarak basılı QR etiketlerini sessizce geçersiz kılıyordu. | Yüksek | `updateMachineAction` içinden `qrToken` yenilemesi kaldırıldı; QR yenileme yalnızca bilinçli `regenerateMachineQrTokenAction` ile yapılır. |
| 2 | Bağımlılık güvenliği | `npm audit` çıktısında `prisma@7.10.1` alt bağımlılıklarından gelen 4 yüksek seviyeli açık (`effect <=3.22.0` ReDoS `GHSA-7589-6fvf-x4pw`, `mysql2 <=3.24.6` SQLi `GHSA-f763-mv98-7rv9`) tespit edildi. | Yüksek | Prisma 7.x ana sürümünü bozmadan `package.json` içine `overrides` (`effect: ^3.22.6`, `mysql2: ^3.27.0`) eklendi; `npm audit` **0 açık** döndü. |
| 3 | Hız sınırı (Rate Limit) | `revokeInvitationAction`, `updateUserRoleAction`, `toggleUserActiveAction` (`src/server/actions/users.ts`), `markNotificationReadAction` (`src/server/actions/notifications.ts`) ve `logoutAction` (`src/server/actions/auth.ts`) yazma aksiyonlarında hız sınırı yoktu; `PATCH /api/notifications` 429 yanıtında `Retry-After` başlığı eksikti. | Orta | Tüm yazma Server Action'larına kullanıcı/işletme veya IP bazlı hız sınırı eklendi; `PATCH /api/notifications` 429 yanıtına `Retry-After` eklendi. |
| 4 | Güvenlik başlıkları ve CSP | `next.config.ts` üzerinde `COOP`, `CORP`, `X-Permitted-Cross-Domain-Policies`, `X-DNS-Prefetch-Control` başlıkları, `worker-src` / `upgrade-insecure-requests` (HTTPS production) yönergeleri ve `/api/auth/:path*` için `Cache-Control: no-store` eksikti. | Orta | Tüm sertleştirme başlıkları eklendi; HTTPS dışı yerel `next start` testlerinde kırılma olmaması için `HSTS`, `upgrade-insecure-requests` ve `useSecureCookies` `APP_URL` HTTPS kontrolüne bağlandı. |
| 5 | Girdi doğrulama (API 500 önlemi) | `/api/notifications`, `/api/machines/[id]/history`, `/api/machines/[id]/history/export` ve `/api/machines/[id]/qr` uç noktaları sorgu parametrelerinde `.parse()` kullandığından limit dışı parametrelerde 400 yerine 500 fırlatabiliyordu. | Orta | Tümü `.safeParse()` ile 400 JSON hata yanıtı döndürecek şekilde güncellendi. |
| 6 | Girdi doğrulama / Mobil UX | Zod 4'te `z.email().trim()` doğrulamayı kırpmadan önce çalıştırdığı için mobil klavyelerde e-posta sonuna eklenen boşluklar (`"ad@domain.com "`) geçersiz sayılabiliyordu. | Orta | `src/lib/validation/auth.ts` içinde `normalizedEmailSchema` (`z.string().trim().toLowerCase().pipe(z.email())`) tanımlandı ve tüm giriş/kayıt/davet şemalarında kullanıldı. |
| 7 | Hata dayanıklılığı | `/davet/[token]` sayfası `decodeURIComponent(token)` çağrısını `try/catch` olmadan yapıyordu. | Düşük | `safeDecodeToken` eklendi (not: geçersiz UTF-8 percent-encoding istekleri Next.js yönlendiricisi tarafından sayfa öncesi yakalanır). |
| 8 | Kod tekrarı | Maliyet hesabı `src/server/actions/faults.ts` ve `src/server/admin-dashboard.ts` içinde ayrı ayrı hesaplanıyordu. | Düşük | Ortak saf modül `src/lib/cost-calculation.ts` oluşturuldu, her iki yer buradan beslendi ve birim testlerle doğrulandı. |
| 9 | Performans (LCP & CLS) | İlk mobil Lighthouse ölçümünde `/panel/arizalar/yeni` 71 puan (LCP 4.4 sn, CLS 0.062) ve `/panel` 88–89 puan (LCP 3.4–3.5 sn) aldı. Kök neden: `FaultVoiceInput` dinamik bileşeninin açıklama alanının üstüne sonradan eklenmesi ve `PanelLayout`/`PanelPage` içinde özet sorgularının başlık akışını beklemesi. | Orta | `FaultVoiceInput` açıklama `<textarea>` altına alındı (`loading: () => null`); `PanelLayout`'taki `NotificationBell` ve `PanelPage`'deki DB özet kartları kendi `Suspense` sınırlarına ayrıldı. Sonuç: `/panel` **88 -> 98**, `/panel/arizalar/yeni` **71 -> 91** (LCP 0.9 sn). |
| 10 | Erişilebilirlik | Ana sayfada (`/`) `<h1>` etiketi eksikti (`CardTitle` `<div>` üretiyordu); `/tasarim-sistemi` sayfasında `<h1>` sonrası `<h2>` atlanıp `<h3>` kullanılmıştı (Lighthouse 98). | Orta | `/` sayfasına semantik `<h1>`, `/tasarim-sistemi` kart başlıklarına semantik `<h2>` eklendi; tüm ölçülen sayfalarda **100/100 Erişilebilirlik** elde edildi. |

---

## 3. OWASP Top 10 (2021) Güvenlik Kontrol Listesi

| Kategori | Durum | Doğrulanan Önlemler ve Kanıtlar |
|---|---|---|
| **A01: Broken Access Control** | Geçti | Her korumalı sayfa, Server Action ve API Route `requireRole` / `assertRole` / `getServerSession` ile sunucuda oturum + rol doğrular. Tüm iş sorguları `createTenantDb(organizationId)` üzerinden zorunlu `AND organizationId` kapsamıyla çalışır. Playwright ile iki kiracı arası IDOR (makine, arıza, QR, geçmiş, CSV, AI, arıza oluşturma) ve Operatör -> Yönetici 403 engelleri doğrulandı. |
| **A02: Cryptographic Failures** | Geçti | Parolalar Better Auth ile güçlü hash'lenir; davet token'ları SHA-256 hash olarak saklanır (`tokenHash`); QR token'ları 192-bit `randomBytes(24)` base64url üretilir; `CRON_SECRET` sabit zamanlı `timingSafeEqual` ile karşılaştırılır; üretimde HTTPS için `Secure` çerez ve `HSTS` aktif. |
| **A03: Injection** | Geçti | Ham SQL (`$queryRaw`/`$executeRaw`) ve `dangerouslySetInnerHTML` sıfır kullanım (`Select-String` taraması temiz). Tüm dış girdiler Zod ile sunucuda doğrulanır. CSV dışa aktarımları `sanitizeCsvCell` ile formül enjeksiyonuna (`=`, `+`, `-`, `@`, `\t`, `\r`) karşı temizlenir. Claude AI istemi kullanıcı metnini `<untrusted_fault_data>` içinde izole eder ve çıktıyı Zod ile doğrular. |
| **A04: Insecure Design** | Geçti | Durum makinesi (`OPEN -> INVESTIGATING -> IN_PROGRESS -> RESOLVED -> CLOSED`) sunucuda zorlanır; kapalı arızalar değiştirilemez; son aktif yönetici silinemez/rolü düşürülemez; AI çağrıları kullanıcı başına günlük limitli ve yinelenen arızada tekrar çağrılmaz. |
| **A05: Security Misconfiguration** | Geçti | `poweredByHeader: false`, sıkı CSP (`object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `COOP`, `CORP`, `Permissions-Policy`. Yüklenen dosyalar `public/` dışında (`storage/uploads`) saklanır ve `default-src 'none'; sandbox` CSP ile yetkili uç noktadan sunulur. |
| **A06: Vulnerable and Outdated Components** | Geçti | `npm audit` **0 açık** (`effect` ve `mysql2` overrides uygulandı). Gereksiz paket yok. |
| **A07: Identification and Authentication Failures** | Geçti | Better Auth `disableSignUp: true`, `httpOnly` + `sameSite: lax` oturum çerezi, parola sıfırlamada tüm oturumları sonlandırma, pasifleştirilen kullanıcının oturumlarını anında silme, giriş/kayıt/sıfırlama/davet akışlarında IP ve hesap bazlı hız sınırı, kullanıcı varlığı sızdırmayan genel hata mesajları. |
| **A08: Software and Data Integrity Failures** | Geçti | `package-lock.json` kilitli; dosya yüklemelerinde MIME + magic bytes + yürütülebilir imza (MZ/ELF/Mach-O/SVG/HTML/PHP/ZIP/PDF) reddi + `sharp` yeniden kodlama (EXIF/GPS silme). |
| **A09: Security Logging and Monitoring Failures** | Geçti | Hata günlüklerinde yalnızca `error.name` yazılır; parola, token, oturum veya kişisel veri loglanmaz. İstemciye iç hata yığını sızdırılmaz. |
| **A10: Server-Side Request Forgery (SSRF)** | Geçti | Kullanıcı girdisinden dış URL'ye sunucu taraflı `fetch` yapılmaz; tüm yönlendirmeler `sanitizeRedirectPath` ile yalnızca göreli iç yollara kısıtlanır. |

---

## 4. Uç Durum ve İki Kiracı Arası (IDOR) Test Matrisi

| Senaryo | Yöntem | Beklenen ve Doğrulanan Sonuç |
|---|---|---|
| Çok büyük dosya (>5 MB) | Vitest + Playwright (`POST /api/faults`) | Sunucu 400 döner (`"Her fotoğraf en fazla 5 MB olabilir."`), dosya yazılmaz. |
| Yürütülebilir / sahte MIME dosya (EXE, SVG, PNG-as-JPG) | Vitest (`validateAndProcessFaultImage`) | Magic-byte ve imza kontrolüyle reddedilir; geçerli görsellerde EXIF tamamen silinir. |
| Boş form alanları | Playwright (`/giris`, `/panel/arizalar/yeni`) + Vitest | Türkçe alan altı hata mesajları gösterilir, istek sunucuya bozuk gitmez. |
| Geçersiz QR / davet token | Playwright (`/m/...`, `/davet/...`) + Vitest | Güvenli "Makine bulunamadı" / "Davet Geçersiz" ekranı, veri sızıntısı yok. |
| Süresi dolmuş / sahte oturum çerezi | Playwright (`/panel`, `/api/notifications`, `/api/faults`, `/api/admin/dashboard/export`) | Sayfada `/giris` yönlendirmesi, API'lerde HTTP 401. |
| Yapay zekâ API hatası (503 / ağ hatası) | Playwright (`page.route` 503 simülasyonu) + Vitest | Arıza kaydı etkilenmez, kullanıcıya anlaşılır Türkçe uyarı ve yeniden deneme seçeneği sunulur. |
| Yavaş / kopuk ağ | Playwright (`page.route` abort) | `"Bağlantı Hatası — Formunuz Kaybolmadı"` uyarısı görünür, başlık/açıklama/taslak korunur. |
| İki kiracı arası erişim (IDOR) | Playwright (Gerçek DB Kiracı A -> Kiracı B) + Vitest (`createTenantDb`) | Sayfalarda "bulunamadı" (Kiracı B metni 0 eşleşme), tüm API'lerde (`/qr`, `/history`, `/export`, `/ai-analysis`, `POST /api/faults`) HTTP 404. |
| Rol izolasyonu (Operatör -> Yönetici) | Playwright (`operator@bartinmetal.demo`) + Vitest (`assertRole`) | `/panel/yonetim` ve `/panel/kullanicilar` 403 "Yetkisiz Erişim" ekranı; CSV dışa aktarım uç noktaları HTTP 403. |

---

## 5. Mobil Lighthouse Ölçüm Sonuçları

Ölçümler production derlemesi (`next build` + `next start`) üzerinde Google Lighthouse CLI (mobil form faktörü, 4× CPU ve mobil ağ kısıtlamalı profil, hedef **90+**) ile alınmıştır.

| Rota | Performans | Erişilebilirlik | En İyi Uygulamalar | FCP | LCP | TBT | CLS | Aktarılan JS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` (Ana Sayfa) | **98** | **100** | **100** | 0.8 s | 0.8 s | 170 ms | 0 | 230.5 KB |
| `/giris` (Giriş) | **99** | **100** | **100** | 0.8 s | 0.8 s | 140 ms | 0 | 203.5 KB |
| `/tasarim-sistemi` (Uygulama Kabuğu) | **94** *(93 -> 94)* | **100** *(98 -> 100)* | **100** | 0.9 s | 0.9 s | 280 ms | 0 | 214.0 KB |
| `/panel` (Özet Panel — oturumlu) | **98** *(88 -> 98)* | **100** | **100** | 1.0 s | 1.0 s | 150 ms | 0 | 213.9 KB |
| `/panel/arizalar/yeni` (Arıza Formu — oturumlu) | **91** *(71 -> 91)* | **100** | **96** | 0.9 s | 0.9 s | 350 ms | 0.02 | 277.4 KB |

> **Not (`/panel/arizalar/yeni` Best Practices 96):** Lighthouse, Next.js App Router'ın dahili inline hidrasyon betikleri nedeniyle CSP'de bulunan `script-src 'unsafe-inline'` yönergesini Chrome DevTools `inspector-issues` altında bilgilendirme olarak işaretlemektedir; sayfa üzerinde konsol hatası veya başarısız ağ isteği yoktur.

---

## 6. Bundle Analizi (`next analyze` ve `.next/static/chunks`)

Next.js 16.5.1 yerleşik Turbopack bundle analiz aracı (`next analyze --output`) ve `.next/static/chunks` ölçümü sonuçları:

- **Toplam istemci JS chunk sayısı:** 44 dosya (tüm uygulama geneli toplam: 1942.1 KB ham / **599.9 KB gzip** — tek bir sayfada yalnızca ilgili rotanın chunk'ları yüklenir)
- **Toplam CSS:** 1 dosya (**75.7 KB ham / 13.2 KB gzip**)
- **Sayfa başına ilk yüklenen aktarılan JS (Lighthouse ölçümü):** 203.5 KB – 277.4 KB
- **Ağır kütüphane kod ayrıştırması (Code Splitting):**
  - `recharts` (`43n200vvn13pq.js`, 414.2 KB ham / **116.1 KB gzip**): `AdminChartsLoader` üzerinden `next/dynamic(..., { ssr: false })` ile ayrılmıştır; yalnızca `/panel/yonetim` sayfasında yüklenir, operatör ve giriş sayfalarının paketine girmez.
  - Web Speech API (`FaultVoiceInput`): `next/dynamic(..., { ssr: false })` ile yalnızca destekleyen tarayıcılarda ve `/panel/arizalar/yeni` ekranında yüklenir.
  - Yazı tipleri: `next/font/google` ile yalnızca 2 aile (`Geist`, `Geist Mono`, `display: "swap"`).
- **Kullanılmayan bağımlılık taraması:** `package.json` bağımlılıklarının tamamı (`cn` -> `src/lib/utils.ts`, `shadcn` -> `src/app/globals.css`, `recharts`, `sharp`, `qrcode`, `better-auth`, `@anthropic-ai/sdk`, `zod`, `radix-ui`, `sonner`, `lucide-react`, `pg`, `@prisma/adapter-pg`, `@prisma/client`) aktif kullanımda doğrulanmıştır.

---

## 7. Kullanıcı Deneyimi (UX) ve Erişilebilirlik Kontrolü

- **Mobil öncelikli görünüm ve dokunma hedefleri:** 390×844 mobil görünümde Playwright ile doğrulandı; buton ve etkileşimli alanlar `min-h-11` / `min-h-12` / `min-h-14` (≥44px) standardında.
- **Klavye gezinmesi ve odak yönetimi:** Tüm sayfalarda `"Ana içeriğe geç"` atlama bağlantısı, `:focus-visible` odak halkası ve Radix Dialog odak tuzağı/Escape desteği mevcut.
- **Ekran okuyucu etiketleri ve kontrast:** Tüm ikonlu butonlarda `aria-label`, dekoratif ikonlarda `aria-hidden="true"`, durum rozetlerinde renk + ikon + metin birlikte kullanılıyor; açık ve koyu tema renk token'ları WCAG AA kontrastını sağlıyor (tüm ölçülen sayfalarda Lighthouse Erişilebilirlik **100/100**).
- **Veri kaybı koruması:** Arıza bildirim ve çözüm formlarında yerel taslak saklama ve ağ hatasında form içeriğini koruma Playwright ile doğrulandı.
