# Production Hazırlığı ve Veritabanı Yedekleme Planı (Faz 16)

Bu doküman, **Atölye Asistanı** uygulamasının canlı sunucuya yüklenmeye hazır duruma getirilmesi (Aşama E) kapsamında uygulanan ortam doğrulaması, üretim log düzeni, hata sayfaları, yedekleme/geri yükleme planı ve production derleme ölçümlerini özetler.

---

## 1. Ortam Değişkenleri ve Açılış Doğrulaması

- Tüm ortam değişkenleri açıklamalarıyla birlikte `.env.example` dosyasında belgelenmiştir.
- Uygulama açılışında `src/instrumentation.ts` (`register()` kancası) üzerinden `src/server/env.ts` içindeki Zod şeması çalıştırılır.
- **Fail-fast davranışı:** Zorunlu değişkenler (`DATABASE_URL`, üretimde `APP_URL` ve en az 32 karakterlik `AUTH_SECRET`) eksik, örnek değer içeriyor veya formatı geçersizse sunucu istek kabul etmeden önce hata fırlatarak durur.
- **Güvenlik:** Doğrulama hatası yalnızca değişken adını ve gerekçesini bildirir; gizli anahtarların gerçek değerini hiçbir zaman loga veya hata mesajına yazmaz.
- **İsteğe bağlı entegrasyonlar:** `ANTHROPIC_API_KEY`, `RESEND_API_KEY` (+ zorunlu `EMAIL_FROM`) ve `CRON_SECRET` boş bırakılırsa ilgili özellik güvenli şekilde devre dışı kalır ve açılışta uyarı logu üretilir.

---

## 2. Üretim Log Düzeni (Hassas Veri Maskeleme)

- Tüm sunucu logları `src/server/logger.ts` üzerinden tek merkezden yönetilir.
- **Üretim biçimi (`NODE_ENV=production`):** PM2 ve merkezi log toplayıcılarla uyumlu tek satırlık yapılandırılmış JSON (`timestamp`, `level`, `service`, `event`, `context`).
- **Otomatik maskeleme (Redaction):**
  - Hassas anahtarlar (`password`, `parola`, `token`, `secret`, `apiKey`, `authorization`, `cookie`, `session`, `email`, `database_url`, `headers`, `prompt`, `transcript` vb.) özyinelemeli olarak `[REDACTED]` ile değiştirilir.
  - Metin içindeki `postgresql://...` bağlantı dizeleri, `Bearer ...` başlıkları, API anahtarları (`sk-ant-...`, `re_...`), e-posta adresleri ve sorgu parametresi token'ları regex ile temizlenir.
  - Yakalanmamış istek hataları (`src/instrumentation.ts` -> `onRequestError`) istek başlıklarını ve sorgu parametrelerini kaydetmez; `/davet/<token>` ve `/m/<token>` yollarını maskeler.
  - Üretimde hata nesnelerinden yalnızca `name`, varsa `code` ve `digest` alanları loglanır; kullanıcı arayüzüne hiçbir teknik hata ayrıntısı veya yığın izi gösterilmez.

---

## 3. Hata Sayfaları, Geliştirme Araçları ve Meta Etiketler

- **Özel 404 sayfası (`src/app/not-found.tsx`):** Sade Türkçe açıklama ve `Panele Dön` / `Ana Sayfaya Git` yönlendirmeleri içeren Server Component.
- **Özel 500 / Hata sınırları (`src/app/error.tsx` ve `src/app/global-error.tsx`):** Next.js 16 `retry()` kurtarma eylemiyle kullanıcıya verilerinin güvende olduğunu ve ne yapması gerektiğini anlatır; yalnızca destek referansı için varsa `error.digest` kodunu gösterir.
- **Geliştirme araçlarının kapatılması:**
  - `next.config.ts` içinde `productionBrowserSourceMaps: false` ve `poweredByHeader: false` ayarlıdır.
  - `/tasarim-sistemi` bileşen vitrini üretimde `notFound()` (HTTP 404) döndürür ve ana sayfadaki bağlantı üretimde gizlenir.
  - Geliştirme e-posta/davet önizleme dosyaları yalnızca üretim dışı ortamda aktiftir.
- **Marka ikonları ve SEO/Meta etiketleri:** Özel Atölye Asistanı `src/app/icon.svg`, `src/app/favicon.ico` (16×16 & 32×32) ve `src/app/apple-icon.png` (180×180) eklendi; kök yerleşim ve tüm sayfa başlık/açıklama/robots etiketleri tamamlandı (`/panel/*` için `noindex, nofollow`).

---

## 4. Veritabanı Yedekleme ve Geri Yükleme Planı

### Günlük Otomatik Yedekleme (`scripts/backup-db.sh`)
- **Araç:** PostgreSQL `pg_dump` özel sıkıştırılmış arşiv biçimi (`--format=custom --compress=9 --no-owner --no-acl`).
- **Güvenlik:** `umask 077` ve `chmod 600` ile yedek dosyaları yalnızca yetkili sistem kullanıcısına açıktır; `DATABASE_URL` çıktılara yazılmaz; Prisma `?schema=public` parametresi `pg_dump` öncesi otomatik temizlenir.
- **Bütünlük doğrulaması:** Her yedek hemen `pg_restore --list` ile doğrulanır ve `.sha256` özet dosyası üretilir.
- **Saklama süresi (Retention):** Varsayılan **14 gün** (`BACKUP_RETENTION_DAYS`). Süresi dolan eski `.dump` ve `.sha256` dosyaları otomatik silinir.
- **Zamanlama (Ubuntu sunucu crontab örneği — her gece 03:00):**

```cron
0 3 * * * /opt/atolye-asistani/scripts/backup-db.sh >> /var/log/atolye-backup.log 2>&1
```

### Yüklenen Fotoğrafların Yedeği
- Arıza fotoğrafları `UPLOAD_DIR` (varsayılan `./storage/uploads`) altında saklanır. Sunucu kurulumunda bu dizinin de günlük artımlı yedeği (`rsync` veya nesne depolama eşitlemesi) alınmalıdır.

### Geri Yükleme Prosedürü (Felaket Kurtarma)
1. Yedek dosyasının SHA-256 bütünlüğünü doğrulayın:
   ```bash
   sha256sum -c /var/backups/atolye-asistani/atolye_asistani_YYYYMMDD_HHMMSS.dump.sha256
   ```
2. Uygulama sunucusunu bakım moduna alın (yazma trafiğini durdurun).
3. Temiz bir hedef veritabanına geri yükleyin (önce test veritabanında doğrulamanız önerilir):
   ```bash
   createdb atolye_asistani_restore
   pg_restore --no-owner --no-acl --dbname="postgresql://atolye_user@localhost:5432/atolye_asistani_restore" /var/backups/atolye-asistani/atolye_asistani_YYYYMMDD_HHMMSS.dump
   ```
4. Uygulama bağlantısını doğruladıktan sonra trafiği yeniden açın. Ayda bir kez temiz test veritabanında geri yükleme tatbikatı yapılması önerilir.

---

## 5. Production Build ve İlk Yükleme Ölçümleri

26 Aralık 2026 tarihinde `npm run build` (`Next.js 16.5.1` + Turbopack) ve `npm start` üzerinde alınan ölçümler:

| Metrik | Ölçülen Değer | Not |
|---|---:|---|
| Derleme (Turbopack compile) | **11.4 sn** | 0 hata, 0 uyarı |
| TypeScript kontrolü (`tsc --noEmit` + build) | **0 hata** | Strict mod |
| Statik / PPR sayfa üretimi | **31 / 31 sayfa** (1.2 sn) | `/_not-found`, `/icon.svg`, `/apple-icon.png` dahil |
| Toplam istemci JS chunk'ları (tüm uygulama) | **46 dosya** — 1983.6 KB ham / **616.0 KB gzip** | Sayfa başına yalnızca ilgili rota chunk'ı yüklenir |
| Toplam CSS | **1 dosya** — 75.9 KB ham / **13.2 KB gzip** | Tailwind CSS 4 |
| İstemci kaynak haritası (`.map`) | **0 dosya** | `productionBrowserSourceMaps: false` |
| `next start` sunucu hazır olma süresi | **~296 ms** | Açılışta Zod ortam doğrulaması + JSON log |
| İlk istek / sıcak istek TTFB (`/`) | **17.4 ms** / **6.6 ms** | Statik önbellekli ana sayfa |
| İlk istek / sıcak istek TTFB (`/giris`) | **426.9 ms** / **45.6 ms** | PPR giriş sayfası |
| Özel 404 yanıtı (`/olmayan-sayfa`) | **HTTP 404** (27.7 ms) | Sade Türkçe yönlendirme, `noindex` |
| Geliştirme aracı (`/tasarim-sistemi`) | **HTTP 404** (21.2 ms) | Üretimde kapalı |
| Temiz veritabanında `prisma migrate deploy` | **9 / 9 migration**, **17 tablo** | Sıfır hata ile uygulandı |
| `pg_dump` + `pg_restore --list` doğrulaması | **88.2 KB** sıkıştırılmış arşiv, **183 TOC öğesi** | Sıkıştırılmış özel biçim doğrulandı |

