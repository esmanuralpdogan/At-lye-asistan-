# Faz 7: QR kod üretimi ve okutma akışı

**Amaç:** Her makineye yapıştırılacak QR kodu üretmek ve okutunca arıza formunu açmak.
**Ön koşul:** faz-6.md tamamlanmış olmalı
**Sonraki faz:** faz-8.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-7.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] `qrcode` paketini kur
- [x] Her makineye tahmin edilemez benzersiz `qrToken` üret
- [x] QR içinde makine ID'si değil bu token olsun: `/m/[token]`
- [x] `/m/[token]` sayfası: giriş yapılmışsa makine özeti ve 'Arıza bildir' butonu
- [x] Girişsiz kullanıcı giriş sonrası aynı sayfaya dönsün
- [x] Yazdırılabilir A4 etiket sayfası (makine adı + QR)
- [x] Gerçek telefonla QR okutma testi yap

## Dört ilke kontrolü
- [x] **Güvenlik:** Token tahmin edilemez uzunlukta olur; token'dan gelen makine, kullanıcının işletmesine aitse gösterilir.
- [x] **Performans ve hız:** QR görselleri sunucuda üretilip önbelleğe alınır.
- [x] **Kullanıcı deneyimi (UX):** QR okutunca en fazla iki dokunuşta arıza formuna ulaşılır.
- [x] **Front-end tasarım kalitesi:** Etiket baskıda net okunur: büyük QR, makine adı, sade çerçeve.

## Bitiş kriteri
Telefonla QR okutulunca doğru makinenin sayfası açılır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: QR kod akışı`
