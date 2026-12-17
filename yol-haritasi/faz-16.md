# Faz 16: Production hazırlığı

**Amaç:** Sistemi sunucuya yüklenmeye hazır hale getirmek (Aşama E).
**Ön koşul:** faz-15.md tamamlanmış olmalı
**Sonraki faz:** faz-17.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-16.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] `.env.example` tüm değişkenleri açıklamalarıyla içersin
- [ ] Ortam değişkenlerini uygulama açılışında Zod ile doğrula
- [ ] `npm run lint`, `npx tsc --noEmit` ve `npm run build` hatasız çalışsın
- [ ] Temiz bir veritabanında `prisma migrate deploy` dene
- [ ] Özel 404 ve 500 sayfaları
- [ ] Üretim için log düzeni (hassas veri loglanmaz)
- [ ] Yedekleme planı: `pg_dump` ile günlük yedek betiği
- [ ] `npm start` ile production modunda yerelde tam deneme

## Dört ilke kontrolü
- [ ] **Güvenlik:** Üretimde hata ayrıntısı kullanıcıya gösterilmez; gizli anahtarlar yalnızca ortam değişkeninde durur; geliştirme araçları kapalıdır.
- [ ] **Performans ve hız:** Production build boyutu ve ilk yükleme süresi ölçülür.
- [ ] **Kullanıcı deneyimi (UX):** Hata sayfaları kullanıcıya ne yapacağını söyler.
- [ ] **Front-end tasarım kalitesi:** Favicon, sayfa başlıkları ve açıklama etiketleri tamamlanır.

## Bitiş kriteri
Production build hatasız, temiz veritabanında migration sorunsuz.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `chore: production hazirligi`
