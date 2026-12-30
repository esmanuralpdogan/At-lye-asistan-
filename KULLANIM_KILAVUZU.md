# Atölye Asistanı — Kullanım Kılavuzu

**Canlı Uygulama:** [https://atolye-asistani-kappa.vercel.app](https://atolye-asistani-kappa.vercel.app)  
**Kaynak Kod (GitHub):** [https://github.com/esmanuralpdogan/At-lye-asistan-](https://github.com/esmanuralpdogan/At-lye-asistan-)

---

## İçindekiler

1. [Uygulamanın Amacı ve Çözüm Yaklaşımı](#1-uygulamanın-amacı-ve-çözüm-yaklaşımı)
2. [Temel Özellikler](#2-temel-özellikler)
3. [Kullanıcı Rolleri ve Yetki Matrisi](#3-kullanıcı-rolleri-ve-yetki-matrisi)
4. [Başlangıç: Hesap Oluşturma, Davetle Katılım ve Giriş](#4-başlangıç-hesap-oluşturma-davetle-katılım-ve-giriş)
5. [Yönetici Kullanım Rehberi](#5-yönetici-kullanım-rehberi)
6. [Operatör Kullanım Rehberi](#6-operatör-kullanım-rehberi)
7. [Teknisyen Kullanım Rehberi](#7-teknisyen-kullanım-rehberi)
8. [Yapay Zekâ Arıza Analizi Nasıl Çalışır?](#8-yapay-zekâ-arıza-analizi-nasıl-çalışır)
9. [Bakım Geçmişi, Tekrar Eden Arıza Tespiti ve Periyodik Bakım](#9-bakım-geçmişi-tekrar-eden-arıza-tespiti-ve-periyodik-bakım)
10. [Mobil Kullanım, Tema ve Erişilebilirlik](#10-mobil-kullanım-tema-ve-erişilebilirlik)
11. [Güvenlik ve Veri İzolasyonu](#11-güvenlik-ve-veri-izolasyonu)
12. [Hızlı Sayfa Haritası ve Demo Hesapları](#12-hızlı-sayfa-haritası-ve-demo-hesapları)
13. [Sık Sorulan Sorular ve Sorun Giderme](#13-sık-sorulan-sorular-ve-sorun-giderme)

---

## 1. Uygulamanın Amacı ve Çözüm Yaklaşımı

Küçük ve orta ölçekli imalat atölyelerinde (KOBİ) makine arızaları ve bakım kayıtları çoğunlukla sözlü iletişim, kâğıt defter veya WhatsApp grupları üzerinden yürütülür. Bu durum; arıza geçmişinin kaybolmasına, aynı arızanın tekrar tekrar yaşanmasına, çözüm bilgisinin yalnızca tek bir ustada kalmasına ve plansız duruş maliyetlerinin görünmez olmasına yol açar.

**Atölye Asistanı**, bu sorunları tek bir Türkçe, mobil öncelikli ve sade web platformunda çözmek için geliştirilmiştir:

- **Hızlı bildirim:** Operatör, makinenin üzerindeki QR kodu telefon kamerasıyla okutarak en fazla birkaç dokunuşla (yazı, ses ve fotoğraf ile) arıza bildirir.
- **Akıllı ön analiz:** Yapay zekâ, bildirimi inceleyerek arıza kategorisi, aciliyet, olası nedenler, çözüm adımları ve zorunlu iş güvenliği uyarıları önerir.
- **Düzenli teknisyen iş akışı:** Yeni arızalar teknisyenlerin **Gelen Yeni Arızalar (Havuz)** kuyruğuna ve bildirim ziline anında düşer; teknisyen işi tek dokunuşla üzerine alır, çözer ve bakım kaydını işler.
- **Ölçülebilir yönetim:** Yöneticiler toplam duruş saatini, tahmini maliyeti, en çok arıza çıkaran makineleri ve periyodik bakım durumlarını grafiklerle izler, CSV/PDF raporu alır.

> **Önemli İlke:** Yapay zekâ yalnızca karar destek amaçlı öneri sunar; nihai teşhis, müdahale ve kayıt kapatma kararı her zaman yetkili teknisyene aittir.

---

## 2. Temel Özellikler

| Modül | Sağladığı Fayda |
|---|---|
| **Çok Kiracılı Yapı ve Roller** | Her işletmenin verisi tamamen izoledir. Operatör, Teknisyen ve Yönetici rolleri sunucu tarafında denetlenir. |
| **Makine Envanteri ve QR Etiketler** | Her makineye tahmin edilemez güvenli QR token atanır; tekli veya toplu yazdırılabilir QR etiketleri üretilir. |
| **Fotoğraflı ve Sesli Arıza Bildirimi** | Arıza başına en fazla 5 fotoğraf (otomatik küçültme + EXIF temizliği) ve Türkçe sesle yazdırma (Web Speech API) desteklenir. |
| **Yapay Zekâ Arıza Analizi** | Arıza kaydını bekletmeden arka planda çalışır; kategori, aciliyet, nedenler, adımlar ve enerji kesme uyarıları üretir. |
| **Teknisyen İş Kuyruğu ve Havuz** | Teknisyen girişte doğrudan iş kuyruğuna yönlenir; atanmamış arızaları tek dokunuşla üzerine alıp durum akışını yönetir. |
| **Bakım Geçmişi ve Tekrar Eden Arıza** | Her makinenin zaman çizelgesi, MTBF ve maliyet metrikleri tutulur; son 30 günde aynı kategoride 3+ arıza otomatik işaretlenir. |
| **Periyodik Bakım ve Bildirimler** | Günlük periyotlarla bakım planları oluşturulur; yaklaşan ve geciken bakımlar için uygulama içi ve e-posta hatırlatması gönderilir. |
| **Yönetici Paneli ve Raporlama** | Tarih aralığına göre duruş süresi, ortalama çözüm süresi ve maliyet grafikleri incelenir; CSV ve yazdırılabilir PDF raporu alınır. |

---

## 3. Kullanıcı Rolleri ve Yetki Matrisi

Platformda üç temel rol bulunur. Yetki kontrolleri yalnızca arayüzde değil, her sunucu işleminde ve API uç noktasında zorunlu olarak uygulanır.

| İşlem / Ekran | Operatör | Teknisyen | Yönetici |
|---|:---:|:---:|:---:|
| Özet Panel (`/panel`) | Görüntüler | Görüntüler | Görüntüler |
| Makine Envanteri ve QR Okutma | Görüntüler | Görüntüler | Görüntüler + Ekler / Düzenler / Arşivler |
| Yeni Arıza Bildirimi (Yazı, Ses, Fotoğraf) | Evet | Evet | Evet |
| Arıza Listesi ve Detay Görüntüleme | Evet | Evet | Evet |
| Yapay Zekâ Analizini Görüntüleme | Evet | Evet | Evet |
| Yapay Zekâ Analizini Yeniden Tetikleme / Puanlama | Hayır | Evet | Evet |
| Teknisyen İş Kuyruğu ve Gelen Arıza Havuzu (`/panel/islerim`) | Hayır | Evet | Evet |
| Arıza Üzerine Alma, Durum Güncelleme, Çözüm & Kapatma | Hayır | Evet | Evet |
| Periyodik Bakım Planı Görüntüleme | Evet | Evet | Evet |
| Periyodik Bakım Planı Oluşturma / Tamamlama | Hayır | Evet | Evet |
| Makine Geçmişi CSV Dışa Aktarma | Hayır | Evet | Evet |
| Yönetici Paneli ve Maliyet Raporu (`/panel/yonetim`) | Hayır | Hayır | Evet |
| Kullanıcı Davet Etme, Rol ve Hesap Yönetimi (`/panel/kullanicilar`) | Hayır | Hayır | Evet |

---

## 4. Başlangıç: Hesap Oluşturma, Davetle Katılım ve Giriş

### 4.1. Ana Sayfa (`/`)
Uygulama açıldığında karşılaştığınız ekranda dört net seçenek bulunur:
- **Giriş Yap:** Mevcut hesabınızla oturum açma ekranına gider.
- **Teknisyen Hesabı Oluştur:** Doğrudan teknisyen kayıt sekmesini açar.
- **İşletme Hesabı Oluştur:** Yeni bir atölye/işletme ve ilk yönetici hesabını oluşturur.
- **Davet bağlantınız mı var? Mevcut atölyeye katılın:** Yöneticinizden aldığınız davet koduyla doğrudan mevcut işletmeye katılmanızı sağlar.

### 4.2. İşletme / Yönetici Hesabı Oluşturma (`/kayit`)
1. **İşletme / Yönetici** sekmesini seçin.
2. **İşletme adı**, isteğe bağlı **sektör**, **yönetici ad soyad**, **e-posta adresi** ve en az 8 karakterli (en az bir harf ve bir rakam içeren) **parolanızı** girin.
3. **İşletme Hesabı Oluştur** butonuna dokunun. İşletmeniz otomatik olarak oluşturulur ve **Özet Panel (`/panel`)** açılır.

### 4.3. Teknisyen Hesabı Oluşturma (`/kayit?rol=teknisyen`)
Giriş sayfasındaki (`/giris`) **Teknisyen** sekmesinden veya alt kısımdaki **Teknisyen Hesabı** butonundan ulaşabilirsiniz. İki alt seçenek vardır:
- **Yeni Teknisyen Hesabı:** Kendi teknik servis veya bakım çalışma alanınız için teknisyen hesabı açar; kayıt sonrası doğrudan **Teknisyen İş Kuyruğu (`/panel/islerim`)** açılır.
- **Davetle Katıl (`/kayit?rol=teknisyen&mod=davet`):** Mevcut bir atölyeye katılmak için işletme yöneticisinin paylaştığı tek kullanımlık davet bağlantısını (`/davet/...`) veya kodunu yapıştırıp ad soyad ve parola belirleyerek doğrudan o işletmenin ekibine katılmanızı sağlar.

> **Not:** Davet bağlantısına doğrudan tıklandığında (`/davet/[token]`) işletme adı ve atanan rol otomatik doğrulanır; yalnızca ad soyad ve parola girilerek hesap tamamlanır.

### 4.4. Giriş Yapma (`/giris`) ve Parola Sıfırlama
1. `/giris` sayfasında **Operatör**, **Teknisyen** veya **Yönetici** sekmelerinden rolünüzle ilgili özet açıklamayı görebilirsiniz (gerçek yetki her zaman sunucudaki hesabınızdan belirlenir).
2. Kayıtlı e-posta adresinizi ve parolanızı girip **Giriş Yap** butonuna basın.
   - **Teknisyen** rolündeki kullanıcılar otomatik olarak **Teknisyen İş Kuyruğu (`/panel/islerim`)** ekranına yönlendirilir.
   - **Operatör** ve **Yönetici** kullanıcıları **Özet Panel (`/panel`)** ekranına yönlendirilir.
   - Bir makine QR kodunu okutup giriş yaptıysanız, giriş sonrasında doğrudan o makinenin ekranına (`/m/[token]`) dönersiniz.
3. Parolanızı unuttuysanız **Şifremi unuttum (`/sifremi-unuttum`)** sayfasından kayıtlı e-posta adresinize parola sıfırlama bağlantısı isteyebilirsiniz.

---

## 5. Yönetici Kullanım Rehberi

### 5.1. Ekip Üyelerini Davet Etme ve Yönetme (`/panel/kullanicilar`)
1. Yan menüden **Kullanıcılar** sayfasına gidin.
2. **Yeni Çalışan Davet Et** formunda e-posta adresini yazın, rolü seçin (**Operatör**, **Teknisyen** veya **Yönetici**) ve daveti oluşturun.
3. Oluşturulan tek kullanımlık davet bağlantısını kopyalayıp çalışana iletin (e-posta servisi aktifse otomatik e-posta da gönderilir).
4. **Bekleyen Davetler** listesinden süresi dolmamış davetleri takip edebilir veya gerekirse iptal edebilirsiniz.
5. **Kayıtlı Kullanıcılar** listesinden ekip üyelerinin rolünü güncelleyebilir veya hesabı pasifleştirebilirsiniz (sistem güvenliği için son aktif yönetici pasifleştirilemez).

### 5.2. Makine Envanteri ve QR Etiketleri (`/panel/makineler`)
1. **Yeni Makine Ekle (`/panel/makineler/yeni`)** ile makine adı, benzersiz **makine kodu** (ör. `CNC-01`), marka, model, seri numarası, konum, kurulum tarihi, kritiklik seviyesi (`Düşük`, `Orta`, `Yüksek`, `Kritik`), durum ve isteğe bağlı **saatlik duruş maliyeti (TL)** bilgilerini kaydedin.
2. Her makine için otomatik olarak güvenli bir QR kodu üretilir.
3. **QR Etiketleri Yazdır (`/panel/makineler/qr-etiketler`)** ekranından tüm makinelerin etiketlerini tek seferde yazdırıp makinelerin üzerine yapıştırabilirsiniz.
4. Kullanım dışı kalan bir makineyi silmek yerine **Arşivle** seçeneğiyle geçmiş verilerini kaybetmeden gizleyebilir, isterseniz sonradan geri alabilirsiniz.
5. Bir etiket hasar görürse veya yetkisiz paylaşıldıysa makine detayından **QR Kodunu Yenile** işlemiyle eski etiketi anında geçersiz kılabilirsiniz.

### 5.3. Yönetici Paneli ve Raporlama (`/panel/yonetim`)
1. Üst filtre çubuğundan hazır dönem (**Son 7 Gün**, **Son 30 Gün**, **Son 90 Gün**, **Bu Ay**) veya en fazla 366 günlük **Özel Tarih Aralığı** seçin.
2. Dört temel KPI kartını izleyin:
   - **Açık Arızalar**
   - **Ortalama Çözüm Süresi**
   - **Toplam Duruş Saati**
   - **Tahmini Toplam Maliyet** (duruş maliyeti + kaydedilen bakım/parça maliyeti)
3. **Arıza Trendi**, **Kategori Dağılımı** ve **En Çok Arıza Çıkaran Makineler** grafik/tablolarını inceleyin.
4. Raporu paylaşmak için:
   - **CSV İndir** ile Excel uyumlu (UTF-8 BOM ve formül enjeksiyonuna karşı korumalı) tablo indirin.
   - **Yazdır / PDF** ile kurumsal başlıklı yazdırılabilir özet rapor alın.

---

## 6. Operatör Kullanım Rehberi

### 6.1. QR Kod ile 3 Dokunuşta Arıza Bildirimi
1. Telefon kamerasıyla arızalı makinenin üzerindeki **QR kodu** okutun.
2. Makine özet ekranı (`/m/[token]`) açılır; makine bilgileri ve son durumu görünür. **Arıza Bildir** butonuna dokunun.
3. Makine otomatik seçili olarak **Yeni Arıza Bildirimi (`/panel/arizalar/yeni`)** ekranı açılır.

> QR kod olmadan da sol/alt menüden **Arızalar → Yeni Arıza Bildir** yolunu kullanıp makineyi listeden seçebilirsiniz.

### 6.2. Arıza Formunu Doldurma, Sesle Yazdırma ve Fotoğraf Ekleme
- **Kısa Başlık ve Açıklama:** Ne olduğunu sade ifadelerle yazın.
- **Sesle Arıza Bildirimi:** Açıklama alanının altındaki **Sesle Yazdır** butonuna dokunup konuşarak Türkçe açıklama ekleyebilirsiniz (destekleyen tarayıcılarda Web Speech API kullanılır; konuşma metni mevcut yazının sonuna eklenir ve düzenlenebilir).
- **Aciliyet ve Makine Durumu:** Aciliyet seviyesini (`Düşük`, `Orta`, `Yüksek`, `Kritik`) ve makinenin çalışmayı durdurup durdurmadığını (**Makine Durdu** anahtarı) işaretleyin.
- **Fotoğraf Ekleme:** En fazla **5 adet** JPEG, PNG veya WebP fotoğraf ekleyebilirsiniz (fotoğraf başına en fazla **5 MB**). Görseller yükleme öncesi sıkıştırılır, sunucuda tekrar işlenir ve gizlilik için EXIF/konum bilgileri otomatik silinir.
- **Taslak ve Ağ Koruması:** Yazdığınız bilgiler yerel taslak olarak korunur. İnternet anlık koparsa hata uyarısı görünür ancak yazdığınız başlık ve açıklama kaybolmaz; bağlantı geldiğinde tekrar gönderebilirsiniz.

### 6.3. Bildirilen Arızanın Takibi
Gönderim sonrası açılan **Arıza Detayı (`/panel/arizalar/[id]`)** sayfasında arızanın güncel durumunu (`Açık`, `İnceleniyor`, `Çözülüyor`, `Çözüldü`, `Kapalı`), atanan teknisyeni, eklenen fotoğrafları ve yapay zekâ ön analizini takip edebilirsiniz.

---

## 7. Teknisyen Kullanım Rehberi

### 7.1. Teknisyen İş Kuyruğu ve Gelen Yeni Arızalar Havuzu (`/panel/islerim`)
Teknisyen hesabı ile giriş yaptığınızda doğrudan **Bana Atanan İşler** ekranı açılır:
- **Gelen Yeni Arızalar (Havuz):** Operatörlerin bildirdiği ve henüz teknisyen atanmamış tüm açık arızalar anında bu sekmeye ve üst çubuktaki **Bildirim Ziline** düşer.
- **Tek Dokunuşla Üzerine Alma:** Havuzdaki bir arızada **Üzerime Al** butonuna dokunduğunuzda arıza size atanır ve iş listenize taşınır.
- **Hızlı Filtreler:** Durum sekmeleri (`Bana Atananlar`, `Havuz`, `Açık`, `İnceleniyor`, `Çözülüyor`, `Çözüldü`, `Kapalı`), metin araması ve aciliyet filtresi ile işlerinizi hızla sıralayabilirsiniz.

### 7.2. Arıza İş Akışı Adımları (`/panel/arizalar/[id]`)
Her arıza kontrollü bir durum akışından geçer; adım atlanması sunucu tarafından engellenir:

```text
Açık ──▶ İnceleniyor ──▶ Çözülüyor ──▶ Çözüldü ──▶ Kapalı
              ▲               │            │
              └───────────────┘            │
                              ▲            │
                              └────────────┘
```

1. **İncelemeye Al (`Açık → İnceleniyor`):** İsteğe bağlı kısa bir inceleme notu yazıp süreci başlatın.
2. **Çözüme Başla (`İnceleniyor → Çözülüyor`):** Onarım başladığında durumu güncelleyin; gerekirse arıza kategorisini manuel olarak düzeltebilirsiniz.
3. **Çözümü Kaydet ve Çözüldü İşaretle (`Çözülüyor → Çözüldü`):**
   - Yapılan işlemi (özet), değiştirilen parçaları, işçilik süresini (dakika) ve varsa parça/bakım maliyetini girin.
   - Kayıt gönderildiğinde makinenin **Bakım Geçmişine** otomatik olarak yeni bir çözüm kaydı işlenir, duruş süresi ve tahmini maliyet hesaplanır.
4. **Arızayı Kapat (`Çözüldü → Kapalı`):** Kontrol sonrası onay penceresinden arızayı kapatın. Kapatılan arızalar denetim bütünlüğü için değiştirilemez.

---

## 8. Yapay Zekâ Arıza Analizi Nasıl Çalışır?

- **Kesintisiz Kayıt:** Yeni bir arıza oluşturulduğunda yapay zekâ analizi arka planda çalışır; yapay zekâ servisi yavaş olsa veya yapılandırılmamış olsa dahi arıza bildirimi anında kaydedilir.
- **Üretilen Çıktılar:**
  - Önerilen arıza kategorisi (Mekanik, Elektrik, Hidrolik, Pnömatik, Yazılım, Termal, Diğer) ve aciliyet seviyesi
  - Güven seviyesi (`Düşük`, `Orta`, `Yüksek`)
  - Kısa özet, olası nedenler listesi ve adım adım çözüm önerileri
  - **Zorunlu Güvenlik Uyarıları:** Elektrik, hidrolik, pnömatik veya termal risk içeren arızalarda enerji kesme ve basınç boşaltma uyarısı sistem tarafından zorunlu olarak eklenir.
- **Şeffaflık ve Geri Bildirim:** Tüm öneriler **"Yapay zekâ önerisidir"** etiketiyle gösterilir. Teknisyen veya yönetici, öneriyi **Faydalı / Faydalı Değil** olarak değerlendirebilir veya gerektiğinde analizi yeniden çalıştırabilir.
- **Günlük Kota:** Kötüye kullanımı ve beklenmedik API maliyetini önlemek için kullanıcı başına günlük analiz sınırı uygulanır (varsayılan: 20 analiz/gün).

---

## 9. Bakım Geçmişi, Tekrar Eden Arıza Tespiti ve Periyodik Bakım

### 9.1. Makine Bakım Geçmişi (`/panel/makineler/[id]`)
Her makine kartında şu bilgiler bir arada bulunur:
- **Güvenilirlik Göstergeleri:** Toplam arıza sayısı, son 30 gündeki arıza sayısı, toplam duruş süresi, ortalama arızalar arası süre (**MTBF**), toplam işçilik süresi ve bakım maliyeti.
- **Birleşik Zaman Çizelgesi:** Arızalar, teknisyen çözümleri ve periyodik bakımlar kronolojik olarak filtrelenebilir (tür, kategori, tarih dönemi).
- **CSV Dışa Aktarım:** Teknisyen ve yöneticiler makinenin geçmişini tek tıkla CSV olarak indirebilir.

### 9.2. Tekrar Eden Arıza Tespiti
Aynı makinede **son 30 gün içinde aynı kategoride 3 veya daha fazla arıza** oluştuğunda sistem bunu otomatik tespit eder:
- Arıza kartlarında ve makine detayında **Tekrar Eden Arıza** uyarı rozeti gösterilir.
- Kök neden incelemesi ve önleyici bakım planlanması için ekibe erken uyarı sağlanır.

### 9.3. Periyodik Bakım Planları (`/panel/bakim`) ve Bildirimler (`/panel/bildirimler`)
- Teknisyenler ve yöneticiler makineler için gün bazlı bakım planları oluşturabilir (ör. "30 günde bir hidrolik filtre kontrolü").
- **Geciken** ve **Yaklaşan** bakımlar üst özet kartlarda renk ve ikonlarla vurgulanır.
- **Bakımı Tamamla** işlemiyle yapılan bakım geçmişe kaydedilir ve bir sonraki bakım tarihi periyoda göre otomatik hesaplanır.
- Her sabah `07:00` (TRT) çalışan otomatik zamanlanmış görev, yaklaşan ve geciken bakımlar için uygulama içi ve e-posta hatırlatmaları üretir.
- Kullanıcılar `/panel/bildirimler#tercihler` bölümünden hatırlatma gün sayısını ve uygulama içi / e-posta bildirim tercihlerini özelleştirebilir.

---

## 10. Mobil Kullanım, Tema ve Erişilebilirlik

- **Mobil Öncelikli Yerleşim:** 360px telefon ekranlarından 1280px+ masaüstü ekranlara kadar taşma olmadan uyumlu çalışır; mobilde alt gezinme çubuğu, masaüstünde yan menü sunulur.
- **Eldiven Dostu Dokunma Hedefleri:** Tüm düğme ve etkileşimli alanlar en az 44×44px olacak şekilde tasarlanmıştır.
- **Açık ve Koyu Tema:** Üst çubuktaki tema anahtarıyla anlık olarak açık veya koyu temaya geçilebilir; iki temada da WCAG AA kontrast standartları korunur.
- **Klavye ve Ekran Okuyucu Desteği:** Tüm sayfalarda *"Ana içeriğe geç"* atlama bağlantısı, görünür odak halkası ve semantik başlık/ARIA etiketleri bulunur; durumlar yalnızca renkle değil ikon ve metinle birlikte gösterilir.

---

## 11. Güvenlik ve Veri İzolasyonu

- **Kiracı İzolasyonu:** Her veritabanı sorgusu oturumdaki kullanıcının `organizationId` kimliğine kilitlenir; farklı işletmelerin makinelerine, arızalarına, QR kodlarına veya raporlarına erişim engellenir.
- **Güvenli Kimlik Doğrulama:** Parolalar güçlü kriptografik özetleme ile saklanır, oturumlar `httpOnly` + `SameSite` + HTTPS `Secure` çerezlerle korunur; giriş, kayıt, davet ve parola sıfırlama uç noktalarında kalıcı hız sınırı (rate limit) uygulanır.
- **Güvenli Dosya Yükleme:** Yüklenen fotoğraflar doğrudan herkese açık klasöre koyulmaz; yalnızca oturumlu ve aynı işletmeye ait kullanıcıların erişebildiği `/api/fault-media/[id]` uç noktasından sunulur.
- **Web Güvenliği:** Sıkı CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` ve açık yönlendirme (Open Redirect) koruması aktiftir.

---

## 12. Hızlı Sayfa Haritası ve Demo Hesapları

### Önemli Sayfa Adresleri

| Yol | Açıklama |
|---|---|
| `/` | Ana giriş sayfası (Giriş, Teknisyen Kaydı, İşletme Kaydı, Davetle Katılım) |
| `/giris` | Rol sekmeli giriş ekranı ve hesap oluşturma seçenekleri |
| `/kayit` | İşletme / Yönetici, Teknisyen ve Davetle Katılım kayıt ekranı |
| `/sifremi-unuttum` | Parola sıfırlama talebi |
| `/davet/[token]` | Tek kullanımlık ekip daveti kabul sayfası |
| `/m/[token]` | Makine QR kod açılış ve hızlı arıza bildirim ekranı |
| `/panel` | Özet panel |
| `/panel/makineler` | Makine envanteri, makine ekleme ve QR etiket yazdırma |
| `/panel/arizalar` | Tüm arızalar listesi ve yeni arıza bildirim formu |
| `/panel/islerim` | Teknisyen iş kuyruğu ve gelen yeni arızalar havuzu |
| `/panel/bakim` | Periyodik bakım planları |
| `/panel/bildirimler` | Bildirim merkezi ve hatırlatma tercihleri |
| `/panel/yonetim` | Yönetici paneli, grafikler ve CSV/PDF raporlama |
| `/panel/kullanicilar` | Ekip davetleri ve kullanıcı yönetimi |

### Örnek Demo Rolleri (Yerel Seed / Sunum Verisi)
Yerel veritabanında `npm run db:seed` çalıştırıldığında **Bartın Metal İşleme Atölyesi** için 3 rol ve örnek makineler/arızalar oluşturulur (parola `.env` içindeki `DEMO_USER_PASSWORD` değerinden gelir; yerel varsayılan değer proje yapılandırmasında tanımlıdır):
- **Yönetici:** `yonetici@bartinmetal.demo` (Ahmet Yılmaz)
- **Teknisyen:** `teknisyen@bartinmetal.demo` (Mehmet Demir)
- **Operatör:** `operator@bartinmetal.demo` (Ayşe Kaya)

> Canlı demo ortamında kendi yeni **İşletme** veya **Teknisyen** hesabınızı `/kayit` ekranından saniyeler içinde oluşturarak da tüm akışları test edebilirsiniz.

---

## 13. Sık Sorulan Sorular ve Sorun Giderme

**1. Sesle arıza yazdırma butonu görünmüyor veya çalışmıyor.**  
Sesle yazdırma özelliği tarayıcının yerleşik **Web Speech API** desteğini kullanır (Chrome, Edge ve güncel Android/iOS tarayıcılarında desteklenir). Desteklemeyen tarayıcılarda uygulama sorunsuz şekilde metin girişi ile çalışmaya devam eder. Mikrofon iznini verdiğinizden emin olun.

**2. Arıza bildirdim ama "Yapay zekâ önerisi devre dışı" uyarısı görünüyor.**  
Yapay zekâ analizi için sunucuda `ANTHROPIC_API_KEY` ortam değişkeninin tanımlı olması gerekir. Anahtar tanımlı değilse veya günlük limit dolduysa arıza kaydı, bildirimler ve teknisyen iş akışı kesintisiz çalışmaya devam eder.

**3. Fotoğraf yüklerken hata alıyorum.**  
Yalnızca **JPEG, PNG veya WebP** formatındaki görseller kabul edilir; her fotoğraf en fazla **5 MB**, tek bir arıza bildiriminde en fazla **5 fotoğraf** yüklenebilir.

**4. Arıza formunu doldururken internet bağlantısı kesildi, yazdıklarım silindi mi?**  
Hayır. Form içeriği yerel taslak olarak saklanır ve bağlantı hatasında girdiğiniz alanlar ekranda korunur; bağlantınız döndüğünde yeniden gönderebilirsiniz.

**5. Makine QR kodunu okuttum ama giriş sayfasına yönlendirdi.**  
Güvenlik gereği işletme makine bilgileri oturum açılmadan gösterilmez. Giriş yaptıktan sonra sistem sizi otomatik olarak okuttuğunuz makinenin sayfasına geri yönlendirir.

**6. Yeni kayıt olan bir teknisyen mevcut bir atölyenin arızalarını nasıl görür?**  
Mevcut bir atölyenin ekibine katılmak için işletme yöneticisinin **Kullanıcılar** sayfasından oluşturduğu davet bağlantısını kullanmanız veya `/kayit?rol=teknisyen&mod=davet` sekmesine davet kodunu girmeniz gerekir.
