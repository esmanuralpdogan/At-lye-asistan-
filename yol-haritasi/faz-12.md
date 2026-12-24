# Faz 12: Bakım geçmişi ve tekrar eden arıza tespiti

**Amaç:** Makine bazında geçmişi göstermek ve tekrar eden arızaları yakalamak.
**Ön koşul:** faz-11.md tamamlanmış olmalı
**Sonraki faz:** faz-13.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-12.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Makine kartına zaman çizelgesi (arızalar, bakımlar, çözümler)
- [x] Kural: aynı makine ve kategoride 30 günde 3 veya daha fazla arıza ise 'tekrar eden arıza' rozeti
- [x] Basit ortalama arızalar arası süre (MTBF) hesabı
- [x] Geçmişte arama ve filtreleme
- [x] Geçmişi yapay zekâ analizine bağla (Faz 10 ile entegrasyonu kontrol et)
- [x] Geçmişi CSV olarak dışa aktar

## Dört ilke kontrolü
- [x] **Güvenlik:** CSV dışa aktarımı yalnızca yetkili rol ve kendi işletme verisi için çalışır; hücre içeriği formül enjeksiyonuna karşı temizlenir.
- [x] **Performans ve hız:** Hesaplamalar veritabanı sorgusunda yapılır; zaman çizelgesi sonsuz kaydırma veya sayfalama kullanır.
- [x] **Kullanıcı deneyimi (UX):** Tekrar eden arıza uyarısı makine kartının en üstünde, anlaşılır cümleyle görünür.
- [x] **Front-end tasarım kalitesi:** Zaman çizelgesi dikey, ikonlu ve tarih gruplamalı tasarlanır.

## Bitiş kriteri
Test verisinde tekrar eden arıza doğru yakalanır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: bakim gecmisi ve tekrar eden ariza`
