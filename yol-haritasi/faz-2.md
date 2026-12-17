# Faz 2: Veritabanı şeması (PostgreSQL + Prisma)

**Amaç:** Tüm veri modelini tasarlamak ve ilk migration'ı çalıştırmak.
**Ön koşul:** faz-1.md tamamlanmış olmalı
**Sonraki faz:** faz-3.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-2.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] PostgreSQL 17'yi yerelde kur, `atolye_asistani` veritabanını oluştur
- [ ] Prisma 7'yi kur; `prisma.config.ts` ve sürücü adaptörü ayarlarını resmi dokümandan kontrol et
- [ ] Modeller: Organization, User, Machine, Fault, FaultMedia, AiAnalysis, MaintenanceLog, MaintenancePlan, Notification
- [ ] Her tabloya `organizationId` ekle (çok kiracılı yapı)
- [ ] Sık sorgulanan alanlara indeks ekle (organizationId, machineId, status, createdAt)
- [ ] İlk migration'ı çalıştır: `npx prisma migrate dev`
- [ ] Demo verisi için `seed` betiği yaz (1 işletme, 3 kullanıcı, 5 makine)
- [ ] `docs/veri-modeli.md` içine basit ilişki şeması yaz

## Dört ilke kontrolü
- [ ] **Güvenlik:** Parola gibi hassas alanlar düz metin tutulmaz; veritabanı kullanıcısı yalnızca gerekli yetkiye sahip olur.
- [ ] **Performans ve hız:** Filtrelenen her sütun için indeks planlanır; gereksiz alan eklenmez.
- [ ] **Kullanıcı deneyimi (UX):** Alan adları ve enum değerleri Türkçe arayüzde kullanılacak etiketlerle eşleştirilebilir olur.
- [ ] **Front-end tasarım kalitesi:** Bu fazda arayüz yoktur; tasarım ilkesi için sadece durum/aciliyet renk eşlemesi `docs` içine not edilir.

## Bitiş kriteri
Migration hatasız çalışır, seed verisi `prisma studio` ile görülür.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: veritabanı şeması ve seed`
