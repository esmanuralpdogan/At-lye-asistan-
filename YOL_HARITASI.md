# Yol Haritası: Atölye Asistanı

Bu dosya projenin ana haritasıdır. Her faz ayrı bir dosyadadır (token dostu), her faz ayrı bir yapay zekâ sohbetinde sırayla çalıştırılır.

## Nasıl çalışılır?
1. Fazı sırayla seç (atlama).
2. Yeni bir sohbet aç, `AGENTS.md` ve `.cursor/rules` dosyalarını okut.
3. Sadece o fazın dosyasını uygula.
4. Yerelde test et, kutuları işaretle, GitHub'a gönder.
5. Bir sonraki faz için **yeni sohbet** aç.

## Teknolojiler ve sürümler
Büyük (major) sürümler sabittir. Tam sürüm numaraları Faz 1 sonunda `npm ls --depth=0` çıktısından aşağıdaki tabloya yazılır ve `package-lock.json` ile kilitlenir.

| Alan | Teknoloji | Hedef sürüm | Kilitlenen sürüm (Faz 1'de doldur) |
|---|---|---|---|
| Çalışma ortamı | Node.js LTS | 24.x | 24.22.3 |
| Çatı | Next.js (App Router) | 16.x | 16.5.1 |
| Arayüz | React | 19.x | 19.3.1 |
| Dil | TypeScript (strict) | 5.x | 5.9.3 |
| Stil | Tailwind CSS | 4.x | 4.3.3 |
| Bileşenler | shadcn/ui | güncel CLI | shadcn 4.24.1 (radix-nova) |
| Veritabanı | PostgreSQL | 17.x | 17.12 |
| ORM | Prisma | 7.x | 7.10.1 |
| Doğrulama | Zod | 4.x | 4.6.7 |
| Kimlik doğrulama | Better Auth (veya Auth.js v5) | güncel | Better Auth 1.7.30 |
| Yapay zekâ | @anthropic-ai/sdk, model: `claude-sonnet-5-5` | güncel | 1.25.0 |
| Görsel işleme | sharp | güncel | 0.35.6 |
| QR | qrcode | güncel | 1.5.4 |
| Grafik | Recharts | güncel | 3.11.3 |
| Test | Vitest, Playwright | güncel | Vitest 5.1.2, Playwright 1.66.1 |
| E-posta | Resend veya SMTP | güncel | Resend API (yerleşik fetch) |
| Sunucu | Ubuntu LTS, Nginx, PM2, Certbot (veya Vercel + Neon) | 24.04 LTS | Vercel (`fra1`) + Neon PostgreSQL (SSL otomatik) |

## Dört temel ilke (her fazda zorunlu)
1. **Güvenlik:** rol ve kiracı kontrolü sunucuda, girdi doğrulama, gizli anahtarlar sunucuda, güvenli yükleme, hız sınırı, HTTPS.
2. **Performans ve hız:** indeksli sorgu, sayfalama, görsel küçültme, lazy load, önbellek, ölçülebilir hedefler (Lighthouse 90+).
3. **Kullanıcı deneyimi (UX):** mobil öncelikli, az dokunuşla işlem, net hata mesajları, yarım kalan işi koruma.
4. **Front-end tasarım kalitesi:** tutarlı tasarım sistemi, yüksek kontrast, erişilebilirlik, açık/koyu tema.

Ayrıntılar `.cursor/rules/` klasöründeki kural dosyalarındadır. Her fazın içinde bu dört ilke için ayrı kontrol maddesi vardır.

## Fazlar
| Faz | Konu | Durum |
|---|---|---|
| 1 | [Proje iskeleti ve geliştirme ortamı](yol-haritasi/faz-1.md) | [x] |
| 2 | [Veritabanı şeması (PostgreSQL + Prisma)](yol-haritasi/faz-2.md) | [x] |
| 3 | [Kimlik doğrulama](yol-haritasi/faz-3.md) | [x] |
| 4 | [Roller ve çok kiracılı veri izolasyonu](yol-haritasi/faz-4.md) | [x] |
| 5 | [Tasarım sistemi ve ana yerleşim](yol-haritasi/faz-5.md) | [x] |
| 6 | [Makine envanteri](yol-haritasi/faz-6.md) | [x] |
| 7 | [QR kod üretimi ve okutma akışı](yol-haritasi/faz-7.md) | [x] |
| 8 | [Arıza bildirimi (form + fotoğraf)](yol-haritasi/faz-8.md) | [x] |
| 9 | [Sesle arıza bildirimi](yol-haritasi/faz-9.md) | [x] |
| 10 | [Yapay zekâ arıza analizi](yol-haritasi/faz-10.md) | [x] |
| 11 | [Arıza iş akışı (teknisyen)](yol-haritasi/faz-11.md) | [x] |
| 12 | [Bakım geçmişi ve tekrar eden arıza tespiti](yol-haritasi/faz-12.md) | [x] |
| 13 | [Periyodik bakım ve bildirimler](yol-haritasi/faz-13.md) | [x] |
| 14 | [Yönetici paneli](yol-haritasi/faz-14.md) | [x] |
| 15 | [Test ve güvenlik/performans sertleştirme](yol-haritasi/faz-15.md) | [x] |
| 16 | [Production hazırlığı](yol-haritasi/faz-16.md) | [x] |
| 17 | [Sunucuya dağıtım, alan adı ve SSL](yol-haritasi/faz-17.md) | [x] |

## Form aşamalarıyla eşleşme
- Aşama D (fazlar sırayla, yerelde hatasız): Faz 1 ile 15
- Aşama E (sunucuya hazır): Faz 16
- Aşama F (canlı yayın): Faz 17
