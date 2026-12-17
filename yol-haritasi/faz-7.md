# Faz 7: QR kod üretimi ve okutma akışı

**Amaç:** Her makineye yapıştırılacak QR kodu üretmek ve okutunca arıza formunu açmak.
**Ön koşul:** faz-6.md tamamlanmış olmalı
**Sonraki faz:** faz-8.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-7.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] `qrcode` paketini kur
- [ ] Her makineye tahmin edilemez benzersiz `qrToken` üret
- [ ] QR içinde makine ID'si değil bu token olsun: `/m/[token]`
- [ ] `/m/[token]` sayfası: giriş yapılmışsa makine özeti ve 'Arıza bildir' butonu
- [ ] Girişsiz kullanıcı giriş sonrası aynı sayfaya dönsün
- [ ] Yazdırılabilir A4 etiket sayfası (makine adı + QR)
- [ ] Gerçek telefonla QR okutma testi yap

## Dört ilke kontrolü
- [ ] **Güvenlik:** Token tahmin edilemez uzunlukta olur; token'dan gelen makine, kullanıcının işletmesine aitse gösterilir.
- [ ] **Performans ve hız:** QR görselleri sunucuda üretilip önbelleğe alınır.
- [ ] **Kullanıcı deneyimi (UX):** QR okutunca en fazla iki dokunuşta arıza formuna ulaşılır.
- [ ] **Front-end tasarım kalitesi:** Etiket baskıda net okunur: büyük QR, makine adı, sade çerçeve.

## Bitiş kriteri
Telefonla QR okutulunca doğru makinenin sayfası açılır.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: QR kod akışı`
