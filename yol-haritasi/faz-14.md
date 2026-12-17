# Faz 14: Yönetici paneli

**Amaç:** Duruş süresi ve maliyeti gösteren yönetim panelini yapmak.
**Ön koşul:** faz-13.md tamamlanmış olmalı
**Sonraki faz:** faz-15.md

> Bu fazı yapay zekâ asistanında **yeni bir sohbette** çalıştır. İlk mesaj: "AGENTS.md ve .cursor/rules dosyalarını oku, sadece yol-haritasi/faz-14.md dosyasındaki işleri sırayla yap, bitirince kutuları işaretle."

## Yapılacaklar
- [ ] KPI kartları: açık arıza, ortalama çözüm süresi, toplam duruş saati, tahmini maliyet
- [ ] Grafikler (Recharts): aylık duruş, makine bazlı arıza, kategori dağılımı
- [ ] Tarih aralığı filtresi
- [ ] Maliyet = duruş saati x saatlik maliyet + parça gideri
- [ ] Toplamları veritabanında hesapla (aggregate sorguları)
- [ ] Sık kullanılan sorgular için önbellek
- [ ] Yazdırılabilir özet rapor veya CSV
- [ ] Mobil görünüm kontrolü

## Dört ilke kontrolü
- [ ] **Güvenlik:** Panel yalnızca ADMIN rolüne açıktır; veriler kendi işletmesiyle sınırlıdır.
- [ ] **Performans ve hız:** Ağır hesaplar sunucuda yapılır, grafikler gerektiğinde yüklenir, sorgular indeks kullanır.
- [ ] **Kullanıcı deneyimi (UX):** Yönetici ilk bakışta durumu anlar: en önemli 4 sayı üstte, ayrıntı aşağıda.
- [ ] **Front-end tasarım kalitesi:** Grafikler erişilebilir renklerle, etiketli ve mobilde okunur boyutta çizilir.

## Bitiş kriteri
Seed verisiyle panel doğru sayı ve grafik gösterir.

## Faz sonu
- [ ] `npm run lint` ve `npm run build` hatasız
- [ ] Yerelde elle test yapıldı, uç durumlar denendi
- [ ] GitHub'a gönderildi. Commit mesajı: `feat: yonetici paneli`
