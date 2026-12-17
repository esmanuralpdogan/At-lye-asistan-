# Faz 5: Tasarım sistemi ve ana yerleşim

**Amaç:** Tüm sayfalarda kullanılacak ortak tasarım dilini ve yerleşimi kurmak.
**Ön koşul:** faz-4.md tamamlanmış olmalı
**Sonraki faz:** faz-6.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-5.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] `npx shadcn@latest init` ile shadcn/ui'ı kur
- [ ] Renk paleti, tipografi ve boşluk ölçeğini belirle, `docs/tasarim.md` içine yaz
- [ ] Açık ve koyu tema ekle
- [ ] Mobilde alt gezinme çubuğu, masaüstünde yan menü yaz
- [ ] Ortak bileşenler: Button, Input, Card, Badge, Dialog, Toast, Skeleton, EmptyState
- [ ] Aciliyet ve durum rozetlerinin renklerini belirle (renk dışında ikon/metin de kullan)
- [ ] Klavye ile gezinme ve odak halkası kontrolü yap

## Dört ilke kontrolü
- [ ] **Güvenlik:** Kullanıcıdan gelen metinler bileşenlerde kaçışlanarak (escape) gösterilir; `dangerouslySetInnerHTML` kullanılmaz.
- [ ] **Performans ve hız:** Yalnızca kullanılan shadcn bileşenleri eklenir; ikonlar tek kütüphaneden alınır.
- [ ] **Kullanıcı deneyimi (UX):** Dokunmatik hedefler en az 44px; atölye ortamı için büyük ve net butonlar.
- [ ] **Front-end tasarım kalitesi:** Tutarlı boşluk, yüksek kontrast (WCAG AA), okunaklı yazı boyutu, boş durum ve yükleniyor ekranları.

## Bitiş kriteri
Örnek sayfada tüm bileşenler iki temada düzgün görünür.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: tasarım sistemi ve layout`
