# Faz 14: Yönetici paneli

**Amaç:** Duruş süresi ve maliyeti gösteren yönetim panelini yapmak.
**Ön koşul:** faz-13.md tamamlanmış olmalı
**Sonraki faz:** faz-15.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-14.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [x] KPI kartları: açık arıza, ortalama çözüm süresi, toplam duruş saati, tahmini maliyet
- [x] Grafikler (Recharts): aylık duruş, makine bazlı arıza, kategori dağılımı
- [x] Tarih aralığı filtresi
- [x] Maliyet = duruş saati x saatlik maliyet + parça gideri
- [x] Toplamları veritabanında hesapla (aggregate sorguları)
- [x] Sık kullanılan sorgular için önbellek
- [x] Yazdırılabilir özet rapor veya CSV
- [x] Mobil görünüm kontrolü

## Dört ilke kontrolü
- [x] **Güvenlik:** Panel yalnızca ADMIN rolüne açıktır; veriler kendi işletmesiyle sınırlıdır.
- [x] **Performans ve hız:** Ağır hesaplar sunucuda yapılır, grafikler gerektiğinde yüklenir, sorgular indeks kullanır.
- [x] **Kullanıcı deneyimi (UX):** Yönetici ilk bakışta durumu anlar: en önemli 4 sayı üstte, ayrıntı aşağıda.
- [x] **Front-end tasarım kalitesi:** Grafikler erişilebilir renklerle, etiketli ve mobilde okunur boyutta çizilir.

## Bitiş kriteri
Seed verisiyle panel doğru sayı ve grafik gösterir.

## Faz sonu
- [x] `npm run lint` ve `npm run build` hatasız
- [x] Yerelde elle test yapıldı, uç durumlar denendi
- [x] GitHub'a gönderildi. Commit mesajı: `feat: yonetici paneli`
