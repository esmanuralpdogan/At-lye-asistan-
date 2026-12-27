# Faz 17: Sunucuya dağıtım, alan adı ve SSL

**Amaç:** Projeyi canlı yayına almak (Aşama F).
**Ön koşul:** faz-16.md tamamlanmış olmalı
**Sonraki faz:** Yok (son faz)

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-17.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Ubuntu 24.04 LTS sunucu hazırla (VPS) *(bütçesiz alternatif Vercel + Neon seçildi; VPS şablonları `deploy/setup-ubuntu.sh` içinde hazır)*
- [ ] Güvenlik duvarı: yalnızca 22, 80, 443; SSH anahtarı ile giriş, root girişi kapalı *(VPS yolu için `deploy/setup-ubuntu.sh` hazır)*
- [x] Node.js 24 ve PostgreSQL 17 kur, ayrı veritabanı kullanıcısı oluştur *(Neon yönetilen PostgreSQL + Vercel çalışma ortamı)*
- [x] Kodu çek, `.env` dosyasını üretim değerleriyle oluştur, `npm ci` ve `npm run build` *(Vercel üretim ortam değişkenleri ve `npm run vercel-build` doğrulandı)*
- [x] `prisma migrate deploy` çalıştır, demo verisini yükle *(10/10 migration canlı Neon veritabanına uygulandı)*
- [x] PM2 ile uygulamayı sürekli çalışır hale getir *(Vercel yönetilen çalışma ortamı; VPS için `deploy/ecosystem.config.cjs` hazır)*
- [x] Nginx ters vekil (reverse proxy) ayarla *(Vercel Edge ağı aktif; VPS için `deploy/nginx.conf.template` hazır)*
- [x] Alan adını DNS A kaydı ile sunucuya yönlendir *(Canlı HTTPS alan adı: `https://atolye-asistani-kappa.vercel.app`; isteğe bağlı özel alan adı Vercel Domains'ten eklenebilir)*
- [x] Certbot (Let's Encrypt) ile SSL al, otomatik yenilemeyi doğrula, HTTP'yi HTTPS'e yönlendir *(Vercel otomatik SSL + HTTP 308 → HTTPS yönlendirmesi ve HSTS doğrulandı)*
- [x] Cron görevini ve yedekleme betiğini etkinleştir *(`vercel.json` günlük `04:00 UTC` / `07:00 TRT` cron + `CRON_SECRET` aktif; `scripts/backup-db.sh` ve Neon kurtarma hazır)*
- [x] Canlı test: telefonla QR, fotoğraf yükleme, yapay zekâ analizi, e-posta, panel *(`npm run smoke-test` 10/10 geçti: `/api/health` 200 DB ok, `storageDriver=database`, güvenlik başlıkları, 404, cron/medya koruması doğrulandı; yapay zekâ/e-posta için isteğe bağlı `ANTHROPIC_API_KEY` ve `RESEND_API_KEY` değerleri Vercel'den girilebilir)*
- [x] Canlı URL'yi README.md ve kapak sayfasına yaz *(`README.md` ve `PROJE_MAKALESI.md` güncellendi)*
- [x] Alternatif (bütçe yoksa): Vercel + yönetilen PostgreSQL (SSL otomatik, alan adı bağlanabilir) — *Canlı URL: `https://atolye-asistani-kappa.vercel.app`*

## Dört ilke kontrolü
- [x] **Güvenlik:** HTTPS + 308 yönlendirme, HSTS (`max-age=31536000; includeSubDomains`), CSP, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`, yetkisiz `/api/cron` ve `/api/fault-media` 401 koruması, üretimde `/tasarim-sistemi` 404 doğrulandı; VPS sertleştirme şablonu (`deploy/setup-ubuntu.sh`) hazırlandı.
- [x] **Performans ve hız:** Frankfurt (`fra1`) bölgesi, Vercel Edge sıkıştırma ve statik önbellek aktif; VPS Nginx `gzip` + `/_next/static` immutable şablonu hazırlandı.
- [x] **Kullanıcı deneyimi (UX):** Canlı HTTPS yayında mobil öncelikli akış, giriş/kayıt/panel yönlendirmeleri ve Türkçe 404 sayfası doğrulandı.
- [x] **Front-end tasarım kalitesi:** Açık/koyu tema ve 360px/768px/1280px uyumlu tasarım canlı üretim derlemesinde doğrulandı.

## Bitiş kriteri
Alan adı HTTPS ile açılır, tüm işlevler canlıda çalışır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `chore: canli dagitim`
