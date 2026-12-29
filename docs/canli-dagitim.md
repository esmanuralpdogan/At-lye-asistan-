# Canlı Dağıtım, Alan Adı ve SSL Rehberi (Faz 17)

Bu doküman, **Atölye Asistanı** uygulamasının canlı yayına alınması (Aşama F) için iki dağıtım yolunu ve canlı doğrulama adımlarını adım adım açıklar:

1. **Seçenek A (Bütçesiz / Hızlı Yol — Seçilen):** Vercel + Yönetilen PostgreSQL (Neon veya Supabase) — otomatik HTTPS/SSL, özel alan adı ve günlük Vercel Cron dahil.
2. **Seçenek B (Kendi Sunucunuz):** Ubuntu 24.04 LTS VPS + PostgreSQL 17 + PM2 + Nginx + Certbot (Let's Encrypt).

---

## Hazırlanan Dağıtım Altyapısı (Repoda Hazır)

| Dosya | Görevi |
|---|---|
| `vercel.json` | Frankfurt (`fra1`) bölgesi, `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build`) ve günlük `04:00 UTC` (`07:00 TRT`) bakım hatırlatma cron tanımı |
| `src/app/api/health/route.ts` | `/api/health` canlı sağlık ve PostgreSQL bağlantı doğrulama uç noktası (`no-store`, hassas veri içermez) |
| `src/server/storage.ts` & `prisma/migrations/20261227000000_add_fault_media_binary_data/` | Sunucusuz (Vercel) ortamda salt-okunur disk kısıtını aşmak için otomatik `STORAGE_DRIVER=database` desteği; VPS/yerelde özel disk (`STORAGE_DRIVER=local`) korunur |
| `src/app/api/cron/maintenance-reminders/route.ts` | Hem Vercel Cron (`GET` + `Authorization: Bearer $CRON_SECRET`) hem VPS crontab (`POST`) için sabit zamanlı (timing-safe) yetkili cron uç noktası |
| `scripts/smoke-test-live.mjs` | Canlı URL üzerinde sağlık, güvenlik başlıkları (CSP/HSTS/XFO), 404, geliştirme aracının kapalılığı ve yetkisiz cron/medya korumasını tek komutla doğrulayan betik |
| `deploy/setup-ubuntu.sh` | Ubuntu 24.04 LTS güvenlik duvarı (UFW 22/80/443), SSH sertleştirme, otomatik güvenlik güncellemeleri, Node.js 24, PostgreSQL 17, PM2, Nginx ve Certbot kurulum şablonu |
| `deploy/ecosystem.config.cjs` | PM2 üretim süreç yapılandırması |
| `deploy/nginx.conf.template` | HTTP→HTTPS 301 yönlendirmesi, TLS 1.2/1.3 (SSL Labs A/A+ hedefi), gzip ve `/_next/static` uzun süreli önbellek içeren Nginx ters vekil şablonu |

---

## Seçenek A: Vercel + Yönetilen PostgreSQL ile Canlı Yayın

### 1. Yönetilen PostgreSQL 17 Veritabanı Oluşturma (Neon — Ücretsiz Katman)

1. [neon.tech](https://neon.tech) üzerinden ücretsiz hesap açın ve yeni proje oluşturun:
   - **PostgreSQL sürümü:** `17`
   - **Bölge (Region):** `AWS Europe (Frankfurt) — eu-central-1` (Vercel `fra1` ile aynı bölgede en düşük gecikme)
   - **Veritabanı adı:** `atolye_asistani`
2. Proje panelindeki **Connection string** (Pooled connection) adresini kopyalayın. Adresin sonunda `?sslmode=require` bulunmalıdır:
   ```text
   postgresql://<kullanici>:<parola>@ep-xxxx-pooler.eu-central-1.aws.neon.tech/atolye_asistani?sslmode=require
   ```
3. *(İsteğe bağlı — Supabase kullanıyorsanız)* `Transaction pooler` veya `Session pooler` PostgreSQL bağlantı dizesini `?sslmode=require` ile alın.

### 2. Gizli Anahtarları Üretme

Yerel terminalde (PowerShell / Bash) iki ayrı 32+ baytlık kriptografik anahtar üretin:

```bash
# AUTH_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# CRON_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Vercel Projesi Oluşturma ve Ortam Değişkenleri

1. [vercel.com](https://vercel.com) üzerinden GitHub hesabınızla giriş yapın ve **Add New → Project** ile `esmanuralpdogan/At-lye-asistan-` deposunu içe aktarın.
2. **Framework Preset:** `Next.js` (otomatik tanınır). `vercel.json` içindeki `fra1` bölgesi, `npm run vercel-build` komutu ve günlük cron otomatik olarak uygulanır.
3. **Environment Variables** (Production ortamı) bölümüne şu değişkenleri ekleyin:

| Değişken | Zorunlu mu? | Örnek / Açıklama |
|---|---|---|
| `DATABASE_URL` | Zorunlu | Neon/Supabase `postgresql://...?sslmode=require` adresi |
| `APP_URL` | Zorunlu | `https://atolye-asistani.vercel.app` (özel alan adı bağlayınca `https://alanadiniz.com` yapıp yeniden dağıtın) |
| `AUTH_SECRET` | Zorunlu | Yukarıda üretilen en az 32 karakterlik rastgele anahtar |
| `CRON_SECRET` | Önerilen | Yukarıda üretilen en az 32 karakterlik hex anahtar (Vercel Cron bu değeri otomatik `Bearer` başlığıyla gönderir) |
| `STORAGE_DRIVER` | Otomatik | Vercel'de (`VERCEL=1`) otomatik `database` seçilir; isterseniz açıkça `database` yazabilirsiniz |
| `ANTHROPIC_API_KEY` | İsteğe bağlı | Claude API anahtarı (yoksa arıza bildirimi çalışır, yapay zekâ önerisi devre dışı kalır) |
| `CLAUDE_MODEL` | İsteğe bağlı | Varsayılan: `claude-sonnet-5-5` |
| `AI_DAILY_LIMIT_PER_USER` | İsteğe bağlı | Varsayılan: `20` |
| `RESEND_API_KEY` | İsteğe bağlı | Resend e-posta API anahtarı |
| `EMAIL_FROM` | `RESEND_API_KEY` varsa zorunlu | `Atölye Asistanı <bildirim@alanadiniz.com>` |
| `LOG_LEVEL` | İsteğe bağlı | Varsayılan: `info` |

4. **Deploy** butonuna tıklayın. Derleme sırasında `npm run vercel-build` sırasıyla şunları çalıştırır:
   - `prisma generate`
   - `prisma migrate deploy` (tüm 10 migration yönetilen PostgreSQL'e güvenle uygulanır)
   - `next build`

### 4. Demo Verisini Yükleme (Yalnızca Demo / Sunum Ortamı İçin)

İlk kurulumdan sonra demo hesabıyla test yapmak isterseniz yerel bilgisayarınızdan yalnızca bir kez yönetilen veritabanına seed çalıştırabilirsiniz (üretim ortamına `DEMO_USER_PASSWORD` ortam değişkeni **eklemeyin**):

```powershell
$env:DATABASE_URL="postgresql://..."
$env:DEMO_USER_PASSWORD="GucluDemoParola!2026"
npx prisma db seed
Remove-Item Env:DATABASE_URL, Env:DEMO_USER_PASSWORD
```

### 5. Özel Alan Adı Bağlama ve Otomatik SSL

1. Vercel proje ayarlarından **Settings → Domains** bölümüne gidin ve alan adınızı ekleyin (ör. `atolye.alanadiniz.com` veya `alanadiniz.com`).
2. Alan adı sağlayıcınızın (Cloudflare, Namecheap, Natro, Turhost vb.) DNS paneline Vercel'in verdiği kaydı ekleyin:
   - Alt alan adı için (`atolye.alanadiniz.com`): **CNAME** → `cname.vercel-dns.com`
   - Kök alan adı için (`alanadiniz.com`): **A** → Vercel'in gösterdiği IPv4 adresi
3. DNS yayılımı tamamlandığında Vercel, Let's Encrypt SSL sertifikasını otomatik oluşturur, yeniler ve HTTP trafiğini HTTPS'e yönlendirir.
4. `APP_URL` ortam değişkenini yeni `https://alanadiniz.com` adresine güncelleyin ve **Redeploy** yapın (QR kod URL'leri, HSTS, Secure çerezler ve e-posta bağlantıları `APP_URL` üzerinden üretilir).

### 6. Yedekleme ve Zamanlanmış Görevler (Vercel + Neon)

- **Günlük bakım hatırlatma cron'u:** `vercel.json` içindeki `0 4 * * *` (UTC `04:00` = Türkiye `07:00`) görevi her sabah `GET /api/cron/maintenance-reminders` uç noktasını `Authorization: Bearer $CRON_SECRET` ile otomatik çağırır. Vercel **Settings → Cron Jobs** ekranından son çalışma loglarını izleyebilirsiniz.
- **Veritabanı yedeklemesi:** Neon ücretsiz katmanda nokta-zamanı kurtarma (Point-in-Time Restore) sunar. Buna ek olarak `scripts/backup-db.sh` betiği herhangi bir makineden `DATABASE_URL` (SSL'li) ile çalıştırılarak şifreli yerel `.dump` + `.sha256` arşivi alınabilir.

---

## Seçenek B: Ubuntu 24.04 LTS VPS ile Canlı Yayın (Referans)

Kendi VPS sunucunuza kurmak isterseniz repodaki `deploy/` şablonlarını kullanabilirsiniz:

1. **Sunucu ve SSH:** Ubuntu 24.04 LTS sunucuya SSH anahtarınızla bağlanın (parola ve `root` girişi kapatılmadan önce SSH anahtarınızı test edin).
2. **Otomatik kurulum ve sertleştirme:**
   ```bash
   APP_DOMAIN="alanadiniz.com" \
   REPO_URL="https://github.com/esmanuralpdogan/At-lye-asistan-.git" \
   sudo -E bash deploy/setup-ubuntu.sh
   ```
   Bu betik UFW'yi yalnızca `22, 80, 443` portlarına açar, SSH'ı sertleştirir (`PermitRootLogin no`, `PasswordAuthentication no`), `unattended-upgrades` kurar, Node.js 24, PostgreSQL 17, PM2, Nginx ve Certbot kurulumlarını yapar.
3. **Veritabanı ve `.env`:** En az yetkili `atolye_user` kullanıcısını oluşturun, `/opt/atolye-asistani/.env` dosyasını `chmod 600` ile hazırlayın (`STORAGE_DRIVER="local"`).
4. **Migration, build ve PM2:**
   ```bash
   cd /opt/atolye-asistani
   npm ci
   npx prisma migrate deploy
   npm run build
   pm2 start deploy/ecosystem.config.cjs --env production
   pm2 save
   ```
5. **DNS A kaydı, Nginx ve Certbot SSL:**
   - Alan adının DNS **A** kaydını VPS IP adresine yönlendirin.
   - `deploy/nginx.conf.template` dosyasını `/etc/nginx/sites-available/atolye-asistani` olarak etkinleştirin (`gzip` + `/_next/static` önbelleği + TLS 1.2/1.3 hazır).
   - `sudo certbot --nginx -d alanadiniz.com -d www.alanadiniz.com` ve `sudo certbot renew --dry-run` çalıştırın.
6. **Cron ve yedekleme:** `deploy/setup-ubuntu.sh` çıktısındaki `backup-db.sh` (03:00) ve `/api/cron/maintenance-reminders` (07:00) crontab satırlarını ekleyin.

---

## Canlı Yayın Doğrulama ve Dört İlke Kontrol Listesi

Canlı URL ayağa kalktıktan sonra aşağıdaki adımları sırayla tamamlayın:

### 1. Otomatik Canlı Doğrulama Betiği

```bash
npm run smoke-test -- https://alanadiniz.com
```

Beklenen çıktı: **8/8 kontrol başarılı** (`/api/health` 200 + DB `ok`, güvenlik başlıkları, HSTS, `/giris` 200, `/olmayan-sayfa` 404, `/tasarim-sistemi` 404, cron ve medya uç noktaları yetkisiz isteklere kapalı).

### 2. Dört İlke Canlı Kontrolü

- **Güvenlik:**
  - [SSL Labs Server Test](https://www.ssllabs.com/ssltest/) üzerinden alan adını tarayıp **A / A+** notunu doğrulayın.
  - `http://alanadiniz.com` adresinin otomatik olarak `https://alanadiniz.com` adresine yönlendiğini doğrulayın.
  - Giriş yapmadan `/panel`, `/api/fault-media/...` ve `/api/cron/maintenance-reminders` erişimlerinin engellendiğini doğrulayın.
- **Performans ve hız:**
  - Canlı URL üzerinde Chrome DevTools → Lighthouse (**Mobile**) çalıştırın; Performans **90+**, Erişilebilirlik **95+**, En İyi Uygulamalar **95+** hedefini kaydedin.
  - Yanıt başlıklarında sıkıştırma (`content-encoding: br` veya `gzip`) ve `/_next/static/*` için `immutable` önbelleğini doğrulayın.
- **Kullanıcı deneyimi (UX — Gerçek Telefon Testi):**
  - Makine QR kodunu telefon kamerasıyla okutun → giriş → 3 dokunuşta arıza bildirimi (fotoğraf + sesle yazdırma).
  - Yapay zekâ analizinin arka planda geldiğini ve "yapay zekâ önerisidir" uyarısını doğrulayın.
  - Parola sıfırlama veya bakım hatırlatma e-postasının ulaştığını doğrulayın.
  - Teknisyen iş akışı (inceleme → çözüm + bakım kaydı) ve yönetici paneli grafiklerini kontrol edin.
- **Front-end tasarım kalitesi:**
  - Canlı sitede **360px (telefon)**, **768px (tablet)** ve **1280px (masaüstü)** genişliklerinde hem **açık** hem **koyu** temada taşma veya kontrast sorunu olmadığını doğrulayın.

### 3. Canlı URL'yi Belgelere İşleme

Canlı yayın doğrulandıktan sonra:
1. `README.md` içindeki **Canlı Sunucu (Demo) URL** satırına canlı HTTPS adresini yazın.
2. `PROJE_MAKALESI.md` kapak bilgilerine canlı demo adresini ekleyin.
3. `yol-haritasi/faz-17.md` ve `YOL_HARITASI.md` içindeki kalan canlı yayın kutularını `[x]` olarak işaretleyip `chore: canli dagitim` ile commit edin.

---

## Canlı Yayın Doğrulama Raporu (Ölçülen Sonuçlar)

- **Canlı Adres:** `https://atolye-asistani-kappa.vercel.app` (Vercel `fra1` Frankfurt + Neon PostgreSQL 17, otomatik HTTPS/SSL)
- **Otomatik Smoke Test (`npm run smoke-test`):** **10/10 geçti** (`/api/health` HTTP 200 + `database: "ok"` + `storageDriver: "database"`, HTTP `308 → HTTPS`, HSTS `max-age=31536000; includeSubDomains`, CSP, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, özel 404, `/tasarim-sistemi` 404, yetkisiz cron `GET`/`POST` 401, yetkisiz medya 401).
- **Canlı Sıkıştırma ve Önbellek:** `content-encoding: br` (Brotli) ve `/_next/static/*` için `public,max-age=31536000,immutable`.
- **Canlı Mobil Lighthouse (`https://atolye-asistani-kappa.vercel.app`):**
  - **Performans:** **92 / 100** (`FCP: 0.9 s`, `LCP: 0.9 s`, `CLS: 0`)
  - **Erişilebilirlik:** **100 / 100**
  - **En İyi Uygulamalar:** **100 / 100**
  - **SEO:** **100 / 100**
- **Canlı Uçtan Uca Akış (Playwright — gerçek HTTPS ortamı):**
  - Demo işletme (**Bartın Metal İşleme Atölyesi**), 3 makine (`CNC-01`, `PRES-02`, `KMP-03`), canlı QR API (`image/svg+xml`) ve mobil QR okutma (`/m/<token>`), gerçek fotoğraf yükleme (`sharp` → WebP → Neon PostgreSQL `binary_data` → `/api/fault-media/[id]` HTTP 200 `image/webp`), tam teknisyen çözüm/bakım kaydı/kapatma akışı, 2 periyodik bakım planı ve Yönetici Paneli grafikleri **0 konsol hatası, 0 sayfa hatası, 0 HTTP 500** ile doğrulandı.
  - `360px`, `768px` ve `1280px` genişliklerde açık ve koyu temada yatay taşma yok (`overflow=false`).
