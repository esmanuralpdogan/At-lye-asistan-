# Faz 8: Arıza bildirimi (form + fotoğraf)

**Amaç:** Operatörün arızayı yazı ve fotoğrafla bildirebilmesi.
**Ön koşul:** faz-7.md tamamlanmış olmalı
**Sonraki faz:** faz-9.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-8.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Form: başlık, açıklama, aciliyet, 'makine durdu mu?' seçeneği
- [x] Telefon kamerasını doğrudan açan fotoğraf alanı (`capture`)
- [x] Fotoğrafı `sharp` ile en fazla 1600px'e küçült, WebP'ye çevir
- [x] MIME türü ve boyut (en fazla 5 MB) doğrulaması
- [x] Dosya adını rastgele üret, orijinal adı kullanma
- [x] Dosyalar herkese açık klasörde değil, yetki kontrolü yapan uç noktadan servis edilir
- [x] Arıza başlangıç zamanını kaydet (duruş süresi için)
- [x] Gönderim sonrası onay ekranı; ağ hatasında formu kaybetmeden uyarı

## Dört ilke kontrolü
- [x] **Güvenlik:** Dosya yüklemede tür ve boyut sunucuda doğrulanır, yürütülebilir dosya reddedilir, EXIF konum bilgisi temizlenir.
- [x] **Performans ve hız:** Görsel yüklemeden önce istemcide, sonra sunucuda küçültülür; yükleme sırasında ilerleme gösterilir.
- [x] **Kullanıcı deneyimi (UX):** Bildirim en fazla üç dokunuşta tamamlanır; form yarım kalırsa taslak korunur.
- [x] **Front-end tasarım kalitesi:** Form alanları büyük, etiketleri net, hata mesajı alanın hemen altında.

## Bitiş kriteri
Telefondan fotoğraflı arıza bildirimi kaydedilir ve görüntülenir.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: arıza bildirimi ve fotoğraf yükleme`
