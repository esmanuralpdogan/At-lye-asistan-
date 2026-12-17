# Faz 1: Proje iskeleti ve geliştirme ortamı

**Amaç:** Çalışan boş bir Next.js projesi ve düzenli bir klasör yapısı kurmak.
**Ön koşul:** Yok (ilk faz)
**Sonraki faz:** faz-2.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-1.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] Node.js 24 LTS kurulu olduğunu doğrula (`node -v`)
- [x] `npx create-next-app@latest` ile TypeScript, Tailwind, App Router, ESLint seçeneklerini kullanarak projeyi oluştur
- [x] `tsconfig.json` içinde `strict: true` olduğunu doğrula
- [x] Prettier ekle ve `npm run format` komutunu tanımla
- [x] Klasörler: `src/app`, `src/components`, `src/lib`, `src/server`, `docs`
- [x] `.env.example` oluştur, `.env` dosyasını `.gitignore` içinde tuttuğunu doğrula
- [x] Depoyu GitHub'a bağla, ilk commit'i at
- [x] `npm ls --depth=0` çıktısındaki gerçek sürümleri `YOL_HARITASI.md` tablosuna yaz

## Dört ilke kontrolü
- [x] **Güvenlik:** `.env` hiçbir koşulda commit edilmez; `next.config` içine temel güvenlik başlıkları taslağı eklenir.
- [x] **Performans ve hız:** Yazı tipleri `next/font` ile yüklenir; gereksiz paket eklenmez.
- [x] **Kullanıcı deneyimi (UX):** `<html lang="tr">` ve doğru `viewport` ayarı yapılır.
- [x] **Front-end tasarım kalitesi:** Tailwind kurulur, renk ve boşluk değişkenleri için temel dosya hazırlanır.

## Bitiş kriteri
`npm run dev` ve `npm run build` hatasız çalışır.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `chore: proje iskeleti`
