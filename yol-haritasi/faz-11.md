# Faz 11: Arıza iş akışı (teknisyen)

**Amaç:** Arızanın açıktan kapanışa kadar takip edilmesi.
**Ön koşul:** faz-10.md tamamlanmış olmalı
**Sonraki faz:** faz-12.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-11.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Durumlar: AÇIK, İNCELENİYOR, ÇÖZÜLÜYOR, ÇÖZÜLDÜ, KAPALI
- [x] Geçerli durum geçiş kurallarını sunucuda tanımla
- [x] Arızayı teknisyene atama
- [x] Çözüm kaydı: yapılan işlem, kullanılan parça, işçilik süresi
- [x] Başlangıç ve bitişten duruş süresini otomatik hesapla
- [x] Teknisyenin 'bana atanan işler' sayfası
- [x] Yapay zekâ önerisine 'faydalı / faydalı değil' geri bildirimi

## Dört ilke kontrolü
- [x] **Güvenlik:** Durum değişikliğini yalnızca yetkili rol yapabilir; her değişiklik kullanıcı ve zaman ile kayıt altına alınır.
- [x] **Performans ve hız:** İş listesi sayfalanır ve duruma göre indeksli sorgulanır.
- [x] **Kullanıcı deneyimi (UX):** Teknisyen tek ekranda arızayı, fotoğrafı, yapay zekâ önerisini ve çözüm formunu görür.
- [x] **Front-end tasarım kalitesi:** Durum çubuğu (stepper) ile arıza ilerlemesi görsel olarak gösterilir.

## Bitiş kriteri
Bir arıza açıktan kapanışa kadar ilerletilir, duruş süresi doğru hesaplanır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: ariza is akisi`
