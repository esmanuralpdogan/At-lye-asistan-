# Faz 15: Test ve güvenlik/performans sertleştirme

**Amaç:** Sistemi test etmek, uç durumları denemek ve açıkları kapatmak.
**Ön koşul:** faz-14.md tamamlanmış olmalı
**Sonraki faz:** faz-16.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-15.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Vitest ile birim testleri: yetki, maliyet hesabı, Zod doğrulamaları
- [ ] Playwright ile uçtan uca test: giriş, arıza bildir, analiz, çöz, kapat
- [ ] Uç durum denemeleri: çok büyük dosya, boş alanlar, geçersiz token, süresi dolmuş oturum, yapay zekâ API hatası, yavaş ağ
- [ ] İki kiracı arası erişim (IDOR) testi tekrarla
- [ ] Güvenlik başlıkları ve CSP ekle
- [ ] Tüm yazma uç noktalarına hız sınırı ekle
- [ ] `npm audit` çalıştır, açıkları gider
- [ ] Lighthouse mobil testi: performans, erişilebilirlik, en iyi uygulamalar için hedef 90+
- [ ] Bundle analizi yap, gereksiz kodu ayıkla
- [ ] Bulgular ve düzeltmeleri `docs/test-raporu.md` dosyasına yaz

## Dört ilke kontrolü
- [ ] **Güvenlik:** OWASP Top 10 maddeleri tek tek kontrol edilir: erişim kontrolü, enjeksiyon, kimlik doğrulama, hassas veri, yapılandırma hataları.
- [ ] **Performans ve hız:** Lighthouse ve bundle analizi sonuçları sayısal olarak rapora yazılır.
- [ ] **Kullanıcı deneyimi (UX):** Hata mesajları, boş durumlar ve yavaş ağ davranışı gerçek telefonda denenir.
- [ ] **Front-end tasarım kalitesi:** Erişilebilirlik kontrolü yapılır: kontrast, klavye gezinmesi, ekran okuyucu etiketleri.

## Bitiş kriteri
Test raporu hazır, kritik açık kalmaz.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `test: testler ve sertlestirme`
