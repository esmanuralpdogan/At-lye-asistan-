# Faz 4: Roller ve çok kiracılı veri izolasyonu

**Amaç:** Operatör, teknisyen ve yönetici rollerini ve işletmeler arası veri ayrımını kurmak.
**Ön koşul:** faz-3.md tamamlanmış olmalı
**Sonraki faz:** faz-5.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-4.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Rol enum'u: OPERATOR, TECHNICIAN, ADMIN
- [x] `requireRole()` yardımcı fonksiyonunu yaz
- [x] Tüm veri sorgularına zorunlu `organizationId` filtresi ekleyen ortak katman yaz
- [x] Yönetici çalışan davet etsin (davet bağlantısı ile)
- [x] Kullanıcı yönetimi sayfası (liste, rol değiştir, pasifleştir)
- [x] Yetkisiz erişim denemesi için 403 sayfası
- [x] İki farklı işletme ile erişim testi yap (A işletmesi B'nin verisini görememeli)

## Dört ilke kontrolü
- [x] **Güvenlik:** Yetki kontrolü yalnızca arayüzde değil sunucuda yapılır; başka işletmenin kaydına kimlikle erişim (IDOR) imkansız olmalıdır.
- [x] **Performans ve hız:** Yetki kontrolü tek yerde toplanır, tekrar eden sorgu yazılmaz.
- [x] **Kullanıcı deneyimi (UX):** Kullanıcı yetkisi olmayan butonu görmez; 403 sayfası ne yapacağını söyler.
- [x] **Front-end tasarım kalitesi:** Rol rozetleri ve kullanıcı tablosu tutarlı bileşenlerle çizilir.

## Bitiş kriteri
İki kiracı testi geçer; rol dışı işlem sunucuda reddedilir.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: roller ve kiracı izolasyonu`
