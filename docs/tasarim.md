# Tasarım Sistemi: Atölye Asistanı

Bu belge, Atölye Asistanı platformunun ortak görsel dilini, renk paletini, tipografi ve boşluk ölçeğini, tema mimarisini, durum/aciliyet rozetlerini ve duyarlı ana yerleşim kurallarını tanımlar.

## 1. Tasarım İlkeleri

- **Mobil öncelikli atölye ergonomisi:** Birincil kullanıcı atölye sahasında telefonla çalışan operatördür. Tüm ekranlar önce `360px` genişlik için tasarlanır, ardından `768px` (tablet) ve `1280px+` (masaüstü) kırılımlarına genişletilir.
- **Büyük ve net dokunma hedefleri:** Tüm etkileşimli öğeler en az `44x44px` (`min-h-11 min-w-11`), birincil saha eylemleri (arıza bildir, kaydet vb.) `48px` (`min-h-12`) yüksekliğindedir.
- **Yüksek kontrast (WCAG AA):** Metinler için en az `4.5:1`, büyük başlık ve arayüz bileşenleri (kenarlık, odak halkası, ikon) için en az `3:1` kontrast sağlanır.
- **Renk tek başına anlam taşımaz:** Aciliyet, arıza durumu, makine durumu ve rol rozetlerinde her zaman renk + ikon (`lucide-react`) + sade Türkçe metin birlikte gösterilir.
- **Sabit renk yok:** Bileşen ve sayfalarda ham hex renk yazılmaz; tüm renkler `src/styles/tokens.css` ve `src/app/globals.css` içindeki CSS değişkenlerinden alınır.
- **Güvenli tema ve hareket:** `dangerouslySetInnerHTML` kullanılmaz; `prefers-reduced-motion: reduce` tercihi tüm geçiş ve animasyonlarda desteklenir.

---

## 2. Renk Paleti

Tüm token'lar `src/styles/tokens.css` içinde tanımlanır ve `src/app/globals.css` içindeki `@theme inline` bloğu ile Tailwind CSS v4 yardımcı sınıflarına bağlanır.

### Yüzey, Metin ve Etkileşim Renkleri

| Token | Tailwind Sınıfı | Açık Tema | Koyu Tema | Kullanım Alanı |
|---|---|---|---|---|
| `--surface` / `--background` | `bg-surface` / `bg-background` | `#ffffff` | `#0b1120` | Ana kart, panel, üst çubuk ve temel yüzey |
| `--surface-muted` / `--muted` | `bg-surface-muted` / `bg-muted` | `#f3f5f8` | `#111827` | Sayfa zemini, ikincil alanlar, tablo başlıkları |
| `--card` | `bg-card` | `#ffffff` | `#111827` | Yükseltilmiş kart ve iletişim kutusu yüzeyi |
| `--secondary` | `bg-secondary` | `#e8edf3` | `#1e293b` | İkincil butonlar, pasif etiket arka planları |
| `--foreground` | `text-foreground` | `#0f172a` | `#f8fafc` | Ana başlık ve gövde metni (~17.7:1 kontrast) |
| `--foreground-muted` / `--muted-foreground` | `text-foreground-muted` / `text-muted-foreground` | `#475569` | `#94a3b8` | Yardımcı açıklama, alt bilgi, etiketler (>6.8:1 kontrast) |
| `--border` | `border-border` | `#cbd5e1` | `#334155` | Kart, liste ve ayırıcı çizgiler |
| `--input` | `border-input` | `#94a3b8` | `#475569` | Form alanı kenarlıkları (>=3:1 UI kontrastı) |
| `--primary` | `bg-primary` / `text-primary` | `#1d4ed8` | `#60a5fa` | Birincil eylem, aktif menü, bağlantılar (>6.7:1 kontrast) |
| `--primary-foreground` | `text-primary-foreground` | `#ffffff` | `#0b1120` | Birincil buton ve rozet içi metin |
| `--focus-ring` / `--ring` | `ring-ring` | `#1d4ed8` | `#60a5fa` | Klavye odak halkası (`2px solid`, `2px` ofset) |
| `--destructive` | `bg-destructive` | `#b91c1c` | `#dc2626` | Yıkıcı eylem butonları (sil, iptal et, kapat) |
| `--destructive-foreground` | `text-destructive-foreground` | `#ffffff` | `#ffffff` | Yıkıcı buton içi metin (>4.6:1 kontrast) |

### Anlamsal Durum Renkleri

| Token | Açık Tema | Koyu Tema | Anlam |
|---|---|---|---|
| `--status-info` | `#0369a1` | `#38bdf8` | Bilgilendirme, orta aciliyet, parça bekleniyor |
| `--status-success` | `#15803d` | `#4ade80` | Çalışıyor, aktif, çözüldü, başarılı işlem |
| `--status-warning` | `#b45309` | `#fbbf24` | Yüksek aciliyet, müdahale ediliyor, bakımda, dikkat |
| `--status-danger` | `#b91c1c` | `#f87171` | Kritik aciliyet, arızalı, açık arıza, hata |
| `--status-neutral` | `#475569` | `#94a3b8` | Düşük aciliyet, pasif, kapatıldı |

---

## 3. Tipografi

Yazı tipleri `next/font/google` ile yalnızca iki aile olarak yüklenir (`latin` ve `latin-ext` — Türkçe karakter desteği tamdır):

- **Ana yazı tipi (`--font-sans`):** `Geist`
- **Eş aralıklı yazı tipi (`--font-mono`):** `Geist Mono` (makine kodları, seri numaraları, QR kimlikleri, tarih/saat damgaları)

### Tipografi Ölçeği

| Rol | Sınıf | Boyut | Satır Yüksekliği | Ağırlık | Kullanım |
|---|---|---|---|---|---|
| Sayfa Başlığı (H1) | `text-2xl sm:text-3xl` | `24px` / `30px` | `1.25` | `600` (`font-semibold`) | Sayfa ana başlığı |
| Bölüm Başlığı (H2) | `text-xl` | `20px` | `1.35` | `600` (`font-semibold`) | Kart grubu veya alt bölüm başlığı |
| Kart Başlığı (H3) | `text-base sm:text-lg` | `16px` / `18px` | `1.4` | `600` (`font-semibold`) | Kart, diyalog, form grubu başlığı |
| Gövde Metni | `text-base` | `16px` | `1.5` | `400` (`font-normal`) | Mobilde en az `16px`; okunaklı uzun metinlerde `max-w-prose` (`65ch`) |
| İkincil / Yardımcı Metin | `text-sm` | `14px` | `1.5` | `400` / `500` | Kart açıklamaları, tablo hücreleri, form yardımı |
| Etiket / Rozet | `text-xs` | `12px` | `1.3` | `600` (`font-semibold`) | Durum rozetleri, meta etiketler |

---

## 4. Boşluk, Köşe Yuvarlaklığı ve Dokunma Ölçeği

4px (`0.25rem`) tabanlı tutarlı boşluk ölçeği kullanılır:

| Token | Değer | Piksel | Tipik Kullanım |
|---|---|---|---|
| `--space-1` | `0.25rem` | `4px` | İkon-metin sıkı aralık |
| `--space-2` | `0.5rem` | `8px` | Rozet içi, küçük grup aralığı |
| `--space-3` | `0.75rem` | `12px` | Form etiketi-alanı arası, kompakt kart içi |
| `--space-4` | `1rem` | `16px` | Standart mobil sayfa kenar boşluğu, ızgara aralığı |
| `--space-6` | `1.5rem` | `24px` | Kart iç boşluğu (`p-6`), bölümler arası boşluk |
| `--space-8` | `2rem` | `32px` | Masaüstü sayfa kenar boşluğu, büyük bölüm ayrımı |
| `--space-12` | `3rem` | `48px` | Büyük yapısal boşluk |

### Köşe Yuvarlaklığı

| Token | Değer | Kullanım |
|---|---|---|
| `--radius-sm` | `0.375rem` (`6px`) | Küçük etiket, odak içi öğeler |
| `--radius-md` | `0.5rem` (`8px`) | Butonlar, form alanları, menü öğeleri |
| `--radius-lg` | `0.75rem` (`12px`) | Kartlar, iletişim kutuları, bildirimler |
| `--radius-full` | `9999px` | Durum/aciliyet rozetleri, avatarlar |

### Dokunma Hedefi

- `--touch-target-min`: `2.75rem` (`44px`) — Tüm buton, bağlantı, form girişi, kapatma ikonu ve alt gezinme öğeleri.
- Birincil saha eylemleri: `3rem` (`48px`, `size="lg"`).

---

## 5. Aciliyet ve Durum Rozetleri

Tek ikon kütüphanesi olarak `lucide-react` kullanılır. Her rozet; semantik renk token'ı, ayırt edici ikon (`aria-hidden="true"`) ve `src/lib/domain-labels.ts` içindeki Türkçe etiket ile gösterilir.

### Arıza Aciliyeti (`FaultPriorityBadge`)

| Değer | Türkçe Etiket | Renk Token'ı | İkon (`lucide-react`) |
|---|---|---|---|
| `LOW` | Düşük | `--status-neutral` | `ArrowDown` |
| `MEDIUM` | Orta | `--status-info` | `Minus` |
| `HIGH` | Yüksek | `--status-warning` | `ArrowUp` |
| `CRITICAL` | Kritik | `--status-danger` | `AlertOctagon` |

### Arıza Durumu (`FaultStatusBadge`)

| Değer | Türkçe Etiket | Renk Token'ı | İkon (`lucide-react`) |
|---|---|---|---|
| `OPEN` | Açık | `--status-danger` | `CircleAlert` |
| `IN_PROGRESS` | Müdahale Ediliyor | `--status-warning` | `Wrench` |
| `WAITING_PART` | Parça Bekliyor | `--status-info` | `Clock` |
| `RESOLVED` | Çözüldü | `--status-success` | `CheckCircle2` |
| `CLOSED` | Kapatıldı | `--status-neutral` | `Archive` |

### Makine Durumu (`MachineStatusBadge`)

| Değer | Türkçe Etiket | Renk Token'ı | İkon (`lucide-react`) |
|---|---|---|---|
| `ACTIVE` | Çalışıyor | `--status-success` | `CheckCircle2` |
| `FAULTY` | Arızalı | `--status-danger` | `TriangleAlert` |
| `IN_MAINTENANCE` | Bakımda | `--status-warning` | `Wrench` |
| `INACTIVE` | Pasif | `--status-neutral` | `PauseCircle` |

### Kullanıcı Rolü ve Hesap Durumu (`RoleBadge`, `UserStatusBadge`)

| Bileşen / Değer | Türkçe Etiket | Renk Token'ı | İkon (`lucide-react`) |
|---|---|---|---|
| `ADMIN` | Yönetici | `--primary` | `ShieldCheck` |
| `TECHNICIAN` | Teknisyen | `--status-warning` | `Wrench` |
| `OPERATOR` | Operatör | `--status-success` | `User` |
| `isActive: true` | Aktif | `--status-success` | `CheckCircle2` |
| `isActive: false` | Pasif | `--status-neutral` | `PauseCircle` |

---

## 6. Açık ve Koyu Tema Mimarisi

- `ThemeProvider` (`src/components/theme/theme-provider.tsx`) üç modu destekler: `system` (Sistem), `light` (Açık) ve `dark` (Koyu).
- Tercih `localStorage` (`atolye-theme`) üzerinde saklanır ve açık sekmeler arasında senkronize olur.
- CSS katmanında `:root` açık tema, `:root.dark` / `[data-theme="dark"]` ve `@media (prefers-color-scheme: dark)` (manuel açık tema seçilmemişken) koyu tema değişkenlerini uygular.
- Hiçbir yerde `dangerouslySetInnerHTML` kullanılmaz.
- `ThemeToggle` bileşeni üst çubukta ve yan menüde en az `44x44px` erişilebilir butonlarla sunulur.

---

## 7. Ana Yerleşim (`AppShell`)

- **Mobil (`< 768px`, 360px öncelikli):**
  - Üstte sabit kompakt başlık çubuğu: marka, işletme adı, tema değiştirici.
  - Ortada kaydırılabilir ana içerik alanı (`#ana-icerik`, alt çubuk yüksekliği kadar güvenli alt boşluk `pb-24`).
  - Altta sabit alt gezinme çubuğu (`aria-label="Mobil alt menü"`): en fazla 4-5 ana hedef, her öğe en az `44x44px` dokunma alanı, ikon + kısa Türkçe etiket, aktif öğede `aria-current="page"`.
- **Masaüstü (`>= 768px` / `md:` ve `1280px+`):**
  - Solda sabit yan menü (`w-64`, `aria-label="Ana menü"`): işletme bilgisi, rol bazlı gezinme öğeleri, alt bölümde kullanıcı kartı, rol rozeti, tema seçici ve çıkış butonu.
  - Sağda geniş ve ferah içerik alanı (`max-w-6xl`).
- **Klavye ile gezinme:**
  - Sayfanın ilk odaklanabilir öğesi görünmezden odağa geçince açılan **"Ana içeriğe geç"** (`#ana-icerik`) bağlantısıdır.
  - Tüm bağlantılar, butonlar ve form kontrolleri yüksek kontrastlı `:focus-visible` halkası gösterir.

---

## 8. Ortak Bileşen Kataloğu

Tüm bileşenler `src/components/ui/` klasöründe bulunur ve shadcn/ui (Radix UI + Tailwind CSS v4) tabanlıdır:

| Bileşen | Dosya | Öne Çıkan Özellikler |
|---|---|---|
| `Button` | `src/components/ui/button.tsx` | `default`, `secondary`, `outline`, `ghost`, `destructive`, `link` varyantları; en az `44px` yükseklik (`lg: 48px`) |
| `Input` | `src/components/ui/input.tsx` | `min-h-11` (`44px`), `16px` mobil metin boyutu (iOS zoom önler), yüksek kontrast kenarlık ve `aria-invalid` desteği |
| `Card` | `src/components/ui/card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardAction` |
| `Badge` | `src/components/ui/badge.tsx` | Standart ve semantik durum varyantları (`info`, `success`, `warning`, `danger`, `neutral`) |
| `Dialog` | `src/components/ui/dialog.tsx` | Radix tabanlı odak tuzağı, `Escape` ile kapanma, `44x44px` erişilebilir kapatma butonu (`aria-label="Kapat"`) |
| `Toaster` / `toast` | `src/components/ui/sonner.tsx` | `sonner` tabanlı, açık/koyu tema uyumlu, `lucide-react` ikonlu başarı/uyarı/hata/bilgi bildirimleri |
| `Skeleton` | `src/components/ui/skeleton.tsx` | `prefers-reduced-motion` uyumlu yükleniyor iskeletleri |
| `EmptyState` | `src/components/ui/empty-state.tsx` | İkon, net Türkçe başlık, yönlendirici açıklama ve isteğe bağlı eylem butonu |
| Durum/Aciliyet Rozetleri | `src/components/ui/status-badges.tsx` | `FaultPriorityBadge`, `FaultStatusBadge`, `MachineStatusBadge` |
| Rol ve Hesap Rozetleri | `src/components/ui/role-badge.tsx`, `src/components/ui/user-status-badge.tsx` | `RoleBadge`, `UserStatusBadge` |

Tüm bileşenler `/tasarim-sistemi` örnek vitrin sayfasında açık ve koyu temada canlı olarak incelenebilir.
