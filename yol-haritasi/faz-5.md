# Faz 5: Tasarım sistemi ve ana yerleşim

**Amaç:** Tüm sayfalarda kullanılacak ortak tasarım dilini ve yerleşimi kurmak.
**Ön koşul:** faz-4.md tamamlanmış olmalı
**Sonraki faz:** faz-6.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-5.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] `npx shadcn@latest init` ile shadcn/ui'ı kur
- [x] Renk paleti, tipografi ve boşluk ölçeğini belirle, `docs/tasarim.md` içine yaz
- [x] Açık ve koyu tema ekle
- [x] Mobilde alt gezinme çubuğu, masaüstünde yan menü yaz
- [x] Ortak bileşenler: Button, Input, Card, Badge, Dialog, Toast, Skeleton, EmptyState
- [x] Aciliyet ve durum rozetlerinin renklerini belirle (renk dışında ikon/metin de kullan)
- [x] Klavye ile gezinme ve odak halkası kontrolü yap

## Dört ilke kontrolü
- [x] **Güvenlik:** Kullanıcıdan gelen metinler bileşenlerde kaçışlanarak (escape) gösterilir; `dangerouslySetInnerHTML` kullanılmaz.
- [x] **Performans ve hız:** Yalnızca kullanılan shadcn bileşenleri eklenir; ikonlar tek kütüphaneden alınır.
- [x] **Kullanıcı deneyimi (UX):** Dokunmatik hedefler en az 44px; atölye ortamı için büyük ve net butonlar.
- [x] **Front-end tasarım kalitesi:** Tutarlı boşluk, yüksek kontrast (WCAG AA), okunaklı yazı boyutu, boş durum ve yükleniyor ekranları.

## Bitiş kriteri
Örnek sayfada tüm bileşenler iki temada düzgün görünür.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: tasarım sistemi ve layout`
