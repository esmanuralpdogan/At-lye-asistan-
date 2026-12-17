# Faz 12: Bakım geçmişi ve tekrar eden arıza tespiti

**Amaç:** Makine bazında geçmişi göstermek ve tekrar eden arızaları yakalamak.
**Ön koşul:** faz-11.md tamamlanmış olmalı
**Sonraki faz:** faz-13.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-12.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Makine kartına zaman çizelgesi (arızalar, bakımlar, çözümler)
- [ ] Kural: aynı makine ve kategoride 30 günde 3 veya daha fazla arıza ise 'tekrar eden arıza' rozeti
- [ ] Basit ortalama arızalar arası süre (MTBF) hesabı
- [ ] Geçmişte arama ve filtreleme
- [ ] Geçmişi yapay zekâ analizine bağla (Faz 10 ile entegrasyonu kontrol et)
- [ ] Geçmişi CSV olarak dışa aktar

## Dört ilke kontrolü
- [ ] **Güvenlik:** CSV dışa aktarımı yalnızca yetkili rol ve kendi işletme verisi için çalışır; hücre içeriği formül enjeksiyonuna karşı temizlenir.
- [ ] **Performans ve hız:** Hesaplamalar veritabanı sorgusunda yapılır; zaman çizelgesi sonsuz kaydırma veya sayfalama kullanır.
- [ ] **Kullanıcı deneyimi (UX):** Tekrar eden arıza uyarısı makine kartının en üstünde, anlaşılır cümleyle görünür.
- [ ] **Front-end tasarım kalitesi:** Zaman çizelgesi dikey, ikonlu ve tarih gruplamalı tasarlanır.

## Bitiş kriteri
Test verisinde tekrar eden arıza doğru yakalanır.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: bakim gecmisi ve tekrar eden ariza`
