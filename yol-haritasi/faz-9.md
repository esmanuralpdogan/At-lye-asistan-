# Faz 9: Sesle arıza bildirimi

**Amaç:** Operatörün konuşarak arıza açıklaması girebilmesi.
**Ön koşul:** faz-8.md tamamlanmış olmalı
**Sonraki faz:** faz-10.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-9.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Tarayıcının Web Speech API'sini `tr-TR` ile kullan
- [x] Mikrofon izin akışını kullanıcıya açıkla
- [x] Konuşulan metni forma yaz, kullanıcı düzeltebilsin
- [x] Desteklemeyen tarayıcıda butonu gizle ve yazıyla devam ettir
- [x] Dinleme durumu için görsel geri bildirim (kayıt animasyonu)
- [x] Gürültülü ortam için kısa ipucu metni ekle

## Dört ilke kontrolü
- [x] **Güvenlik:** Ses kaydı sunucuya gönderilmez veya saklanmaz; yalnızca yazıya çevrilmiş metin kaydedilir. Bu durum arayüzde belirtilir.
- [x] **Performans ve hız:** Özellik gerektiğinde yüklenir (lazy load), ana paketi şişirmez.
- [x] **Kullanıcı deneyimi (UX):** Tek dokunuşla başla/bitir, hata durumunda yazıya geçiş önerilir.
- [x] **Front-end tasarım kalitesi:** Mikrofon butonu belirgin, durumuna göre renk ve ikon değiştirir.

## Bitiş kriteri
Telefonda konuşulan arıza açıklaması forma doğru yazılır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: sesle bildirim`
