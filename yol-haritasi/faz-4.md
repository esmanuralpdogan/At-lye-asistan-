# Faz 4: Roller ve çok kiracılı veri izolasyonu

**Amaç:** Operatör, teknisyen ve yönetici rollerini ve işletmeler arası veri ayrımını kurmak.
**Ön koşul:** faz-3.md tamamlanmış olmalı
**Sonraki faz:** faz-5.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-4.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Rol enum'u: OPERATOR, TECHNICIAN, ADMIN
- [ ] `requireRole()` yardımcı fonksiyonunu yaz
- [ ] Tüm veri sorgularına zorunlu `organizationId` filtresi ekleyen ortak katman yaz
- [ ] Yönetici çalışan davet etsin (davet bağlantısı ile)
- [ ] Kullanıcı yönetimi sayfası (liste, rol değiştir, pasifleştir)
- [ ] Yetkisiz erişim denemesi için 403 sayfası
- [ ] İki farklı işletme ile erişim testi yap (A işletmesi B'nin verisini görememeli)

## Dört ilke kontrolü
- [ ] **Güvenlik:** Yetki kontrolü yalnızca arayüzde değil sunucuda yapılır; başka işletmenin kaydına kimlikle erişim (IDOR) imkansız olmalıdır.
- [ ] **Performans ve hız:** Yetki kontrolü tek yerde toplanır, tekrar eden sorgu yazılmaz.
- [ ] **Kullanıcı deneyimi (UX):** Kullanıcı yetkisi olmayan butonu görmez; 403 sayfası ne yapacağını söyler.
- [ ] **Front-end tasarım kalitesi:** Rol rozetleri ve kullanıcı tablosu tutarlı bileşenlerle çizilir.

## Bitiş kriteri
İki kiracı testi geçer; rol dışı işlem sunucuda reddedilir.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: roller ve kiracı izolasyonu`
