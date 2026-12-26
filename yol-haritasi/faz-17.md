# Faz 17: Sunucuya dağıtım, alan adı ve SSL

**Amaç:** Projeyi canlı yayına almak (Aşama F).
**Ön koşul:** faz-16.md tamamlanmış olmalı
**Sonraki faz:** Yok (son faz)

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-17.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Ubuntu 24.04 LTS sunucu hazırla (VPS)
- [ ] Güvenlik duvarı: yalnızca 22, 80, 443; SSH anahtarı ile giriş, root girişi kapalı
- [ ] Node.js 24 ve PostgreSQL 17 kur, ayrı veritabanı kullanıcısı oluştur
- [ ] Kodu çek, `.env` dosyasını üretim değerleriyle oluştur, `npm ci` ve `npm run build`
- [ ] `prisma migrate deploy` çalıştır, demo verisini yükle
- [ ] PM2 ile uygulamayı sürekli çalışır hale getir
- [ ] Nginx ters vekil (reverse proxy) ayarla
- [ ] Alan adını DNS A kaydı ile sunucuya yönlendir
- [ ] Certbot (Let's Encrypt) ile SSL al, otomatik yenilemeyi doğrula, HTTP'yi HTTPS'e yönlendir
- [ ] Cron görevini ve yedekleme betiğini etkinleştir
- [ ] Canlı test: telefonla QR, fotoğraf yükleme, yapay zekâ analizi, e-posta, panel
- [ ] Canlı URL'yi README.md ve kapak sayfasına yaz
- [ ] Alternatif (bütçe yoksa): Vercel + yönetilen PostgreSQL (SSL otomatik, alan adı bağlanabilir) — *Kod ve dağıtım şablonları hazır (`vercel.json`, `STORAGE_DRIVER=database`, `/api/health`, Vercel Cron `GET`, `scripts/smoke-test-live.mjs`, `deploy/*`, `docs/canli-dagitim.md`); canlı Vercel projesi, yönetilen PostgreSQL ve alan adı bağlanınca yukarıdaki canlı doğrulama maddeleri tamamlanacaktır.*

## Dört ilke kontrolü
- [ ] **Güvenlik:** Sunucu sertleştirme (güvenlik duvarı, SSH anahtarı, otomatik güvenlik güncellemeleri) yapılır; SSL notu A seviyesinde hedeflenir.
- [ ] **Performans ve hız:** Nginx'te sıkıştırma (gzip/brotli) ve statik dosya önbelleği açılır; canlıda Lighthouse tekrar çalıştırılır.
- [ ] **Kullanıcı deneyimi (UX):** Canlıda telefondan tam akış denenir; alan adı kolay hatırlanır.
- [ ] **Front-end tasarım kalitesi:** Canlı sistemde tasarımın iki temada ve farklı ekran boyutlarında bozulmadığı kontrol edilir.

## Bitiş kriteri
Alan adı HTTPS ile açılır, tüm işlevler canlıda çalışır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `chore: canli dagitim`
