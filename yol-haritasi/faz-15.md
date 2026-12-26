# Faz 15: Test ve güvenlik/performans sertleştirme

**Amaç:** Sistemi test etmek, uç durumları denemek ve açıkları kapatmak.
**Ön koşul:** faz-14.md tamamlanmış olmalı
**Sonraki faz:** faz-16.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-15.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Vitest ile birim testleri: yetki, maliyet hesabı, Zod doğrulamaları
- [x] Playwright ile uçtan uca test: giriş, arıza bildir, analiz, çöz, kapat
- [x] Uç durum denemeleri: çok büyük dosya, boş alanlar, geçersiz token, süresi dolmuş oturum, yapay zekâ API hatası, yavaş ağ
- [x] İki kiracı arası erişim (IDOR) testi tekrarla
- [x] Güvenlik başlıkları ve CSP ekle
- [x] Tüm yazma uç noktalarına hız sınırı ekle
- [x] `npm audit` çalıştır, açıkları gider
- [x] Lighthouse mobil testi: performans, erişilebilirlik, en iyi uygulamalar için hedef 90+
- [x] Bundle analizi yap, gereksiz kodu ayıkla
- [x] Bulgular ve düzeltmeleri `docs/test-raporu.md` dosyasına yaz

## Dört ilke kontrolü
- [x] **Güvenlik:** OWASP Top 10 maddeleri tek tek kontrol edilir: erişim kontrolü, enjeksiyon, kimlik doğrulama, hassas veri, yapılandırma hataları.
- [x] **Performans ve hız:** Lighthouse ve bundle analizi sonuçları sayısal olarak rapora yazılır.
- [x] **Kullanıcı deneyimi (UX):** Hata mesajları, boş durumlar ve yavaş ağ davranışı gerçek telefonda denenir.
- [x] **Front-end tasarım kalitesi:** Erişilebilirlik kontrolü yapılır: kontrast, klavye gezinmesi, ekran okuyucu etiketleri.

## Bitiş kriteri
Test raporu hazır, kritik açık kalmaz.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `test: testler ve sertlestirme`
