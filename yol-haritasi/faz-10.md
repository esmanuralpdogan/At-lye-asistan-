# Faz 10: Yapay zekâ arıza analizi

**Amaç:** Bildirilen arızayı Claude API ile analiz edip yapılandırılmış öneri üretmek.
**Ön koşul:** faz-9.md tamamlanmış olmalı
**Sonraki faz:** faz-11.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-10.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] `@anthropic-ai/sdk` kur; API anahtarı yalnızca sunucuda `.env` içinde
- [ ] Model adını ortam değişkeninden oku (`CLAUDE_MODEL`, örn. `claude-sonnet-5-5`)
- [ ] Sistem komutu: Türkçe yanıt veren atölye bakım uzmanı; emin olmadığında bunu söylesin
- [ ] Girdi: açıklama + fotoğraf + makine bilgisi + makinenin son 5 arızası
- [ ] Çıktı JSON: kategori, aciliyet, olası nedenler, çözüm adımları, güvenlik uyarısı, güven seviyesi
- [ ] Çıktıyı Zod ile doğrula; bozuk çıktıda tekrar dene veya hata göster
- [ ] Zaman aşımı ve hata yönetimi; analiz başarısız olsa bile arıza kaydı kaybolmaz
- [ ] Sonucu `AiAnalysis` tablosuna kaydet
- [ ] Arayüzde 'Yapay zekâ önerisidir, teknisyen onaylamalıdır' ibaresi göster
- [ ] Kullanıcı başına günlük analiz limiti koy (maliyet koruması)

## Dört ilke kontrolü
- [ ] **Güvenlik:** API anahtarı istemciye asla gitmez; kullanıcı metni komuttan ayrı veri olarak verilir (prompt injection koruması); elektrik/basınç gibi tehlikelerde 'önce enerjiyi kes' uyarısı zorunludur; günlük limit vardır.
- [ ] **Performans ve hız:** Analiz arka planda çalışır, sayfa beklemez; `max_tokens` sınırlanır; aynı arıza için tekrar analiz yapılmaz.
- [ ] **Kullanıcı deneyimi (UX):** Bekleme sırasında 'analiz ediliyor' durumu görünür; sonuç sade adımlar halinde ve okunaklı sunulur.
- [ ] **Front-end tasarım kalitesi:** Güven seviyesi ve uyarılar renk + ikon ile ayırt edilir; adımlar numaralı listedir.

## Bitiş kriteri
Gerçek bir arıza fotoğrafı için tutarlı ve doğrulanmış JSON analizi üretilir.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: yapay zeka arıza analizi`
