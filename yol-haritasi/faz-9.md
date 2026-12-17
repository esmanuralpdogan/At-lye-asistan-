# Faz 9: Sesle arıza bildirimi

**Amaç:** Operatörün konuşarak arıza açıklaması girebilmesi.
**Ön koşul:** faz-8.md tamamlanmış olmalı
**Sonraki faz:** faz-10.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-9.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Tarayıcının Web Speech API'sini `tr-TR` ile kullan
- [ ] Mikrofon izin akışını kullanıcıya açıkla
- [ ] Konuşulan metni forma yaz, kullanıcı düzeltebilsin
- [ ] Desteklemeyen tarayıcıda butonu gizle ve yazıyla devam ettir
- [ ] Dinleme durumu için görsel geri bildirim (kayıt animasyonu)
- [ ] Gürültülü ortam için kısa ipucu metni ekle

## Dört ilke kontrolü
- [ ] **Güvenlik:** Ses kaydı sunucuya gönderilmez veya saklanmaz; yalnızca yazıya çevrilmiş metin kaydedilir. Bu durum arayüzde belirtilir.
- [ ] **Performans ve hız:** Özellik gerektiğinde yüklenir (lazy load), ana paketi şişirmez.
- [ ] **Kullanıcı deneyimi (UX):** Tek dokunuşla başla/bitir, hata durumunda yazıya geçiş önerilir.
- [ ] **Front-end tasarım kalitesi:** Mikrofon butonu belirgin, durumuna göre renk ve ikon değiştirir.

## Bitiş kriteri
Telefonda konuşulan arıza açıklaması forma doğru yazılır.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: sesle bildirim`
