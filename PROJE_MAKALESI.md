# Atölye Asistanı: KOBİ'ler için Yapay Zekâ Destekli Arıza Takip Platformu

**Hazırlayan:** Esma Nur ALPDOĞAN
**Program:** Yapay Zekâ Operatörlüğü / Robotik ve Yapay Zekâ, Bartın MYO
**Ders:** Güncel Yapay Zekâ Uygulamaları
**Danışman:** Öğr. Gör. Celal DEMİR
**Canlı Demo URL:** [https://atolye-asistani-kappa.vercel.app](https://atolye-asistani-kappa.vercel.app)
**GitHub Kaynak Kod:** [https://github.com/esmanuralpdogan/At-lye-asistan-](https://github.com/esmanuralpdogan/At-lye-asistan-)

---

## Özet

Atölye Asistanı, küçük ve orta ölçekli imalat işletmelerinde makine arızalarının kâğıt, defter ve WhatsApp mesajlarıyla takip edilmesi sorununu çözen bir web platformudur. Operatör arızayı telefonundan fotoğraf, ses veya kısa bir yazıyla bildirir. Yapay zekâ arızayı sınıflandırır, olası nedenleri ve çözüm adımlarını önerir. Sistem bakım geçmişini saklar, tekrar eden arızaları yakalar ve yöneticiye duruş süresi ile maliyeti gösteren bir panel sunar.

---

## 1. Problem Tanımı

Küçük atölyelerde ve imalat işletmelerinde bakım süreci genellikle dağınık yürütülür:

- **Arıza kaydı tutulmaz.** Arızalar sözlü veya WhatsApp üzerinden iletilir, bir süre sonra kaybolur.
- **Aynı arıza tekrar eder.** Geçmiş kayıt olmadığı için kök neden bulunmaz, aynı sorun tekrar tekrar çözülür.
- **Bilgi kişiye bağlıdır.** Çözüm yöntemini yalnızca tecrübeli usta bilir. Usta işten ayrıldığında bilgi de gider.
- **Duruşun maliyeti görünmez.** Makinenin ne kadar süre durduğu ve bunun işletmeye maliyeti ölçülmez.
- **Mevcut yazılımlar uygun değil.** Kurumsal bakım yazılımları KOBİ için pahalı, karmaşık ve çoğunlukla Türkçe destekten yoksundur.

Sonuç olarak işletmeler plansız duruşlar yaşar, bakım kararlarını veriye dayanmadan alır ve verimlilik kaybeder.

---

## 2. Çözüm

Atölye Asistanı bu problemi dört adımda çözer:

1. **Kolay bildirim:** Operatör, makinenin üzerindeki QR kodu telefonla okutur. Arıza formu o makine için otomatik açılır. Fotoğraf, ses veya yazı ile bildirim yapılır.
2. **Yapay zekâ analizi:** Gelen bildirim yapay zekâ modeline iletilir. Model arıza türünü, aciliyet seviyesini, olası nedenleri ve adım adım çözüm önerisini üretir.
3. **Bakım geçmişi:** Her arıza, yapılan işlem ve harcanan süre ile birlikte makine kartına kaydedilir. Sistem aynı makinede tekrar eden arızaları tespit eder ve uyarır.
4. **Yönetici paneli:** Duruş süresi, arıza sıklığı ve tahmini maliyet grafiklerle izlenir. Periyodik bakım hatırlatmaları otomatik gönderilir.

Yapay zekâ yalnızca öneri sunar, son kararı teknisyen verir. Bu yaklaşım hatalı önerilerin doğrudan işlem olarak uygulanmasını önler.

---

## 3. Çözüm Mimarisi

```
 Operatör (Telefon)          Teknisyen / Yönetici (Tarayıcı)
        │                              │
        └──────────────┬───────────────┘
                       ▼
          ┌─────────────────────────┐
          │  Ön Yüz (Next.js)       │
          │  Mobil öncelikli arayüz │
          └────────────┬────────────┘
                       ▼
          ┌─────────────────────────┐
          │  Sunucu Katmanı         │
          │  API, kimlik doğrulama, │
          │  rol ve yetki kontrolü  │
          └──────┬───────────┬──────┘
                 ▼           ▼
        ┌──────────────┐  ┌────────────────┐
        │ PostgreSQL   │  │ Yapay Zekâ API │
        │ (Prisma ORM) │  │ (Claude)       │
        └──────────────┘  └────────────────┘
```

**Temel modüller**

| Modül | Görevi |
|---|---|
| Kimlik ve rol yönetimi | Operatör, teknisyen ve yönetici rolleri |
| Makine envanteri | Makine kartları ve QR kod üretimi |
| Arıza bildirimi | Fotoğraf, ses ve yazı ile mobil bildirim |
| Yapay zekâ analizi | Sınıflandırma, neden ve çözüm önerisi |
| Bakım geçmişi | Kayıtlar, tekrar eden arıza tespiti, hatırlatmalar |
| Yönetici paneli | Duruş süresi ve maliyet grafikleri |

**Teknoloji yığını**

- **Ön yüz:** Next.js, TypeScript, Tailwind CSS, shadcn/ui
- **Veritabanı:** PostgreSQL, Prisma ORM
- **Yapay zekâ:** Claude API
- **Yayın:** Vercel (`fra1` Frankfurt) ve Neon PostgreSQL (otomatik HTTPS/SSL); ayrıca VPS kurulumu için Nginx + Let's Encrypt (Certbot) şablonları

Kesin sürüm numaraları yol haritasında (faz dosyalarında) belirtilmiştir.

---

## 4. Hedef Kitle

**Birincil kullanıcılar**
- Küçük ve orta ölçekli imalat atölyeleri (metal işleme, plastik, ahşap, tekstil)
- Organize sanayi bölgelerindeki 5–50 makineli işletmeler

**Kullanıcı rolleri**
- **Operatör:** Arızayı bildirir. Teknik bilgisi sınırlı olabilir, bu yüzden arayüz çok basit olmalıdır.
- **Teknisyen:** Arızayı inceler, çözüm uygular ve kaydı kapatır.
- **Yönetici / İşletme sahibi:** Panelden duruş ve maliyeti izler, bakım kararı verir.

**Neden bu kitle?** Bu işletmeler bakım yazılımına ihtiyaç duyar ancak mevcut çözümleri pahalı ve karmaşık bulur. Basit, mobil ve Türkçe bir araç bu boşluğu doldurur.

---

## 5. Kazanımlar

**İşletme açısından**
- Arıza kayıtlarının tek yerde ve düzenli tutulması
- Arıza çözüm süresinin kısalması
- Tekrar eden arızaların fark edilmesi ve kök nedene inilmesi
- Duruş maliyetinin görünür hale gelmesi
- Ustanın bilgisinin sistemde kalıcı hale gelmesi

**Öğrenci açısından (proje kazanımları)**
- Yapay zekâ destekli yazılım geliştirme sürecinin baştan sona uygulanması
- Faz faz yol haritası ile planlı geliştirme
- Güvenlik, performans, kullanıcı deneyimi ve tasarım kalitesi ilkelerinin uygulanması
- Gerçek bir sunucuya dağıtım ve canlı yayın deneyimi
- Ticari olarak sunulabilecek bir ürün prototipi

---

## 6. Tasarım İlkeleri

Projenin tüm fazlarında şu dört ilke öncelenir:

1. **Güvenlik:** Rol bazlı yetkilendirme, işletmeler arası veri izolasyonu, girdi doğrulama, güvenli dosya yükleme, API anahtarlarının sunucuda saklanması, HTTPS.
2. **Performans ve hız:** Görsellerin yüklemeden önce küçültülmesi, veritabanı indeksleri, sayfalama, gereksiz isteklerin azaltılması, hızlı ilk yükleme.
3. **Kullanıcı deneyimi (UX):** Mobil öncelikli tasarım, en fazla üç dokunuşta arıza bildirimi, net hata mesajları, eldivenli kullanıma uygun büyük butonlar.
4. **Front-end tasarım kalitesi:** Tutarlı bileşen sistemi, okunaklı tipografi, yüksek kontrast, açık ve koyu tema, erişilebilirlik.

---

## 7. İş Modeli ve Geleceğe Bakış

- **Abonelik:** Aylık, makine sayısına göre paketler (örneğin 10 makineye kadar).
- **İlk adım:** Bartın ve çevresindeki 1–2 atölyede ücretsiz pilot uygulama, geri bildirimle iyileştirme.
- **Gelecek geliştirmeler:** Sensör verisiyle (ESP32) otomatik arıza uyarısı, yedek parça stok takibi, bildirim entegrasyonları.

---

## 8. Sonuç

Atölye Asistanı, KOBİ'lerin en büyük sorunlarından biri olan plansız makine duruşlarını yapay zekâ desteğiyle azaltmayı hedefler. Proje hem gerçek bir ihtiyaca cevap verir hem de yapay zekâ destekli yazılım geliştirme sürecinin tüm aşamalarını (planlama, geliştirme, test, dağıtım) kapsar.
