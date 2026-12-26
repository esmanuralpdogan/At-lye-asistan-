# Atölye Asistanı: KOBİ'ler için Yapay Zekâ Destekli Arıza Takip Platformu

T.C. Bartın Üniversitesi, Bartın Meslek Yüksekokulu, Elektronik ve Otomasyon Bölümü
Yapay Zekâ Operatörlüğü Programı
2026 – 2027 Eğitim-Öğretim Yılı, Final Proje Dosyası

| Proje Künye Alanı | Proje Bilgileri |
|---|---|
| Projenin Adı | Atölye Asistanı: KOBİ'ler için Yapay Zekâ Destekli Arıza Takip Platformu |
| Projenin Konusu ve Amacı | Atölyelerde makine arızalarını yapay zekâ ile analiz eden ve takip eden web platformu geliştirmek. |
| Kullanılan Temel Teknolojiler | Next.js, TypeScript, PostgreSQL, Prisma, Tailwind CSS, Claude API |
| Canlı Sunucu (Demo) URL | Canlı yayın sonrası eklenecek (bkz. [docs/canli-dagitim.md](docs/canli-dagitim.md)) |
| GitHub Kaynak Kod Linki | [github.com/esmanuralpdogan/At-lye-asistan-](https://github.com/esmanuralpdogan/At-lye-asistan-) |
| Öğrencinin Adı Soyadı | Esma Nur ALPDOĞAN |
| Öğrenci Numarası / Program | 26019921002 / Yapay Zekâ Operatörlüğü |
| Dersin Adı ve Kodu | Güncel Yapay Zekâ Uygulamaları |
| Danışman Öğretim Elemanı | Öğr. Gör. Celal DEMİR |
| Teslim Tarihi | Teslim tarihini buraya yaz |

## Proje Hakkında

Küçük atölyelerde makine arızaları kâğıt ve WhatsApp ile takip ediliyor. Atölye Asistanı, operatörün arızayı fotoğraf veya sesle bildirmesini, yapay zekânın arızayı analiz edip çözüm önermesini ve yöneticinin duruş süresini ve maliyeti panelden izlemesini sağlar.

Ayrıntılı anlatım için: [PROJE_MAKALESI.md](PROJE_MAKALESI.md)

## Teknik Dokümanlar

- [Canlı Dağıtım, Alan Adı ve SSL Rehberi (Vercel + VPS)](docs/canli-dagitim.md)
- [Production Hazırlığı ve Veritabanı Yedekleme Planı](docs/yedekleme-ve-production.md)
- [Test, Güvenlik ve Performans Raporu](docs/test-raporu.md)
- [Veritabanı Veri Modeli](docs/veri-modeli.md)
- [Tasarım Sistemi](docs/tasarim.md)

## Proje Durumu

Faz 1–16 tamamlandı; Faz 17 canlı dağıtım altyapısı (`vercel.json`, sunucusuz görsel depolama, `/api/health`, VPS şablonları ve canlı doğrulama betiği) hazırlandı. Canlı sunucu ve alan adı bağlandıktan sonra yukarıdaki **Canlı Sunucu (Demo) URL** satırı güncellenecektir.
