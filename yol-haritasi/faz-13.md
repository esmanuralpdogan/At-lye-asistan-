# Faz 13: Periyodik bakım ve bildirimler

**Amaç:** Planlı bakımları hatırlatmak.
**Ön koşul:** faz-12.md tamamlanmış olmalı
**Sonraki faz:** faz-14.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-13.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Bakım planı: makine, periyot (gün), son bakım, sonraki bakım
- [x] Yaklaşan ve geciken bakımlar listesi
- [x] Günlük kontrol için zamanlanmış görev (sunucu cron'u, gizli anahtarla korunan uç nokta)
- [x] E-posta bildirimi (Resend veya SMTP)
- [x] Uygulama içi bildirim zili ve okundu işaretleme
- [x] Kullanıcı bildirim tercihleri

## Dört ilke kontrolü
- [x] **Güvenlik:** Zamanlanmış görev uç noktası gizli anahtarla korunur; e-postalarda hassas veri ve doğrudan oturum bağlantısı bulunmaz.
- [x] **Performans ve hız:** Bildirimler toplu üretilir; aynı bildirim tekrar gönderilmez.
- [x] **Kullanıcı deneyimi (UX):** Bildirim tek dokunuşla ilgili makineye götürür; gürültü olmaması için tercih ayarı bulunur.
- [x] **Front-end tasarım kalitesi:** Bildirim zili ve liste tasarımı tema ile uyumlu, okunmamışlar belirgin.

## Bitiş kriteri
Yaklaşan bakım için hem uygulama içi hem e-posta bildirimi gelir.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: periyodik bakim ve bildirimler`
