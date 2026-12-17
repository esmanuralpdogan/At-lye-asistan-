# Faz 6: Makine envanteri

**Amaç:** Makinelerin eklenip listelenebildiği envanter modülünü yapmak.
**Ön koşul:** faz-5.md tamamlanmış olmalı
**Sonraki faz:** faz-7.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-6.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Makine ekleme/düzenleme/silme (yalnızca ADMIN)
- [ ] Alanlar: ad, seri no, marka, konum, kurulum tarihi, kritiklik seviyesi, saatlik duruş maliyeti (TL)
- [ ] Zod ile form ve sunucu doğrulaması
- [ ] Liste sayfası: arama, filtre, sayfalama
- [ ] Makine kartı sayfası (özet bilgi + sonraki fazlarda geçmiş buraya eklenecek)
- [ ] Silme yerine arşivleme (soft delete)

## Dört ilke kontrolü
- [ ] **Güvenlik:** Doğrulama hem istemcide hem sunucuda yapılır; yalnızca yetkili rol değiştirebilir.
- [ ] **Performans ve hız:** Liste sunucuda sayfalanır, aramada indeks kullanılır.
- [ ] **Kullanıcı deneyimi (UX):** Liste mobilde kart görünümüne dönüşür; silme işlemi onay ister, arşivden geri alınabilir.
- [ ] **Front-end tasarım kalitesi:** Makine kartı okunaklı bilgi hiyerarşisiyle tasarlanır, boş liste için yönlendirici ekran vardır.

## Bitiş kriteri
Makine ekleme, arama ve arşivleme çalışır.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: makine envanteri`
