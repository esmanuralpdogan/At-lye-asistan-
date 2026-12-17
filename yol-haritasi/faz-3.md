# Faz 3: Kimlik doğrulama

**Amaç:** Güvenli kayıt, giriş ve çıkış akışını kurmak.
**Ön koşul:** faz-2.md tamamlanmış olmalı
**Sonraki faz:** faz-4.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-3.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] Better Auth (veya Auth.js v5) seç, seçimini `YOL_HARITASI.md` tablosuna yaz
- [ ] İşletme + yönetici hesabı oluşturan kayıt sayfası yaz
- [ ] Giriş ve çıkış akışını yaz
- [ ] Oturum çerezi: `httpOnly`, `secure`, `sameSite=lax`
- [ ] Giriş denemelerine hız sınırı (rate limit) ekle
- [ ] Korumalı sayfalar için proxy/middleware yaz (Next.js 16'daki güncel adlandırmayı dokümandan kontrol et)
- [ ] Hata mesajları kullanıcı dostu ama bilgi sızdırmayan şekilde yaz
- [ ] Parola sıfırlama akışını ekle

## Dört ilke kontrolü
- [ ] **Güvenlik:** Parolalar güçlü algoritmayla hash'lenir; hata mesajları 'e-posta mı parola mı yanlış' ayrımını belli etmez; hız sınırı vardır.
- [ ] **Performans ve hız:** Oturum kontrolü sunucuda ve hafif yapılır; her istekte gereksiz veritabanı sorgusu atılmaz.
- [ ] **Kullanıcı deneyimi (UX):** Mobilde klavye tipi doğru seçilir (`type=email`), parola göster/gizle butonu ve net hata mesajları bulunur.
- [ ] **Front-end tasarım kalitesi:** Giriş ve kayıt sayfaları sade, ortalanmış, yüksek kontrastlı olur.

## Bitiş kriteri
Kayıt, giriş, çıkış çalışır; girişsiz kullanıcı korumalı sayfaya giremez.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: kimlik doğrulama`
