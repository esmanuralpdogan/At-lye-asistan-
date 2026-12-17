# Faz 11: Arıza iş akışı (teknisyen)

**Amaç:** Arızanın açıktan kapanışa kadar takip edilmesi.
**Ön koşul:** faz-10.md tamamlanmış olmalı
**Sonraki faz:** faz-12.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-11.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Durumlar: AÇIK, İNCELENİYOR, ÇÖZÜLÜYOR, ÇÖZÜLDÜ, KAPALI
- [ ] Geçerli durum geçiş kurallarını sunucuda tanımla
- [ ] Arızayı teknisyene atama
- [ ] Çözüm kaydı: yapılan işlem, kullanılan parça, işçilik süresi
- [ ] Başlangıç ve bitişten duruş süresini otomatik hesapla
- [ ] Teknisyenin 'bana atanan işler' sayfası
- [ ] Yapay zekâ önerisine 'faydalı / faydalı değil' geri bildirimi

## Dört ilke kontrolü
- [ ] **Güvenlik:** Durum değişikliğini yalnızca yetkili rol yapabilir; her değişiklik kullanıcı ve zaman ile kayıt altına alınır.
- [ ] **Performans ve hız:** İş listesi sayfalanır ve duruma göre indeksli sorgulanır.
- [ ] **Kullanıcı deneyimi (UX):** Teknisyen tek ekranda arızayı, fotoğrafı, yapay zekâ önerisini ve çözüm formunu görür.
- [ ] **Front-end tasarım kalitesi:** Durum çubuğu (stepper) ile arıza ilerlemesi görsel olarak gösterilir.

## Bitiş kriteri
Bir arıza açıktan kapanışa kadar ilerletilir, duruş süresi doğru hesaplanır.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: ariza is akisi`
