# Veri Modeli — Atölye Asistanı

Bu doküman, Faz 2 kapsamında PostgreSQL 17 ve Prisma 7 ile tasarlanan çok kiracılı (multi-tenant) veri modelini, tablo ilişkilerini, indeks stratejisini, güvenlik kararlarını ve arayüzde kullanılacak Türkçe etiket ile durum/aciliyet renk eşlemelerini özetler.

---

## 1. İlişki Şeması (ER Diyagramı)

```mermaid
erDiagram
    Organization ||--o{ User : "barındırır"
    Organization ||--o{ Invitation : "gönderir"
    Organization ||--o{ Machine : "sahiptir"
    Organization ||--o{ Fault : "kapsar"
    Organization ||--o{ FaultMedia : "kapsar"
    Organization ||--o{ AiAnalysis : "kapsar"
    Organization ||--o{ MaintenanceLog : "kapsar"
    Organization ||--o{ MaintenancePlan : "kapsar"
    Organization ||--o{ Notification : "kapsar"

    Machine ||--o{ Fault : "yaşar"
    Machine ||--o{ MaintenanceLog : "bakım geçmişi"
    Machine ||--o{ MaintenancePlan : "planlı bakım"
    Machine ||--o{ Notification : "ilgili bildirim"

    User ||--o{ Fault : "bildirir (reportedBy)"
    User ||--o{ Fault : "atanır (assignedTo)"
    User ||--o{ AiAnalysis : "onaylar (approvedBy)"
    User ||--o{ Invitation : "davet eder (invitedBy)"
    User ||--o{ MaintenanceLog : "uygular (performedBy)"
    User ||--o{ Notification : "alır"

    Fault ||--o{ FaultMedia : "ek dosya"
    Fault ||--o| AiAnalysis : "yapay zekâ önerisi"
    Fault ||--o{ MaintenanceLog : "onarım kaydı"
    Fault ||--o{ Notification : "tetikler"

    MaintenancePlan ||--o{ MaintenanceLog : "gerçekleşen bakım"
```

---

## 2. Tablolar ve Çok Kiracılı Yapı

Kiracı (işletme) izolasyonunu sağlamak için `Organization` dışındaki **tüm tablolarda** zorunlu `organization_id` (`organizationId`) sütunu ve indeksi bulunur. Her sunucu sorgusu oturumdaki kullanıcının `organizationId` değeri ile filtrelenir (IDOR önlemi).

| Model             | Tablo Adı           | Görevi                                                                                    |
| ----------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| `Organization`    | `organizations`     | İşletme (kiracı) kaydı ve varsayılan saatlik duruş maliyeti                               |
| `User`            | `users`             | İşletmeye bağlı operatör, teknisyen ve yönetici hesapları                                 |
| `Invitation`      | `invitations`       | Tek kullanımlık, süreli ve SHA-256 özetli çalışan davet kayıtları                         |
| `Machine`         | `machines`          | Makine envanteri, kritiklik seviyesi, benzersiz `qr_token` ve arşivleme bilgisi           |
| `Fault`           | `faults`            | Arıza bildirimleri, kategori, aciliyet, durum, duruş süresi ve tahmini maliyet            |
| `FaultMedia`      | `fault_media`       | Arızaya eklenen fotoğraf/ses kayıtları (sunucu içi `storage_key`, boyut ve transkript)    |
| `AiAnalysis`      | `ai_analyses`       | Yapay zekâ arıza önerileri, güven seviyesi, önbellek için `input_hash` ve teknisyen onayı |
| `MaintenanceLog`  | `maintenance_logs`  | Arıza onarımı ve periyodik bakım işlem kayıtları                                          |
| `MaintenancePlan` | `maintenance_plans` | Makine bazlı periyodik bakım takvimi (`interval_days`, `next_due_at`)                     |
| `Notification`    | `notifications`     | Kullanıcıya özel uygulama içi bildirim ve hatırlatmalar                                   |

---

## 3. Güvenlik ve Performans Kararları

### Güvenlik

- **Parola saklama:** `User` modelinde düz metin parola alanı yoktur; yalnızca `passwordHash` (`password_hash`) tutulur.
- **Tahmin edilemez kimlikler:** Tüm birincil anahtarlar sıralı tamsayı yerine `cuid()` kullanır; makine QR bağlantıları ayrı bir benzersiz `qrToken` üzerinden çalışır.
- **Dosya güvenliği:** `FaultMedia` herkese açık dosya yolu tutmaz; yalnızca rastgele `storageKey` saklar ve yetkili uç noktadan servis edilir.
- **En az yetki ilkesi (Veritabanı kullanıcısı):** Uygulama `postgres` süper kullanıcısı ile değil, yalnızca `atolye_asistani` veritabanı üzerinde yetkili, `NOSUPERUSER NOCREATEROLE NOREPLICATION` özellikli ayrı bir veritabanı kullanıcısı (`atolye_user`) ile bağlanır.
  - Yerel geliştirmede Prisma `migrate dev` gölge veritabanı (shadow database) oluşturabildiği için geliştirme kullanıcısında `CREATEDB` bulunur.
  - Canlı ortamda (Faz 16) `prisma migrate deploy` kullanılır ve uygulama çalışma kullanıcısından `CREATEDB` yetkisi kaldırılır (yalnızca ilgili şemada `SELECT, INSERT, UPDATE, DELETE` yetkisi verilir).

### Performans ve İndeks Stratejisi

- Tüm kiracı tablolarında `organization_id` ve `created_at` indeksleri bulunur.
- Sık sorgulanan `machine_id`, `status` ve bileşik filtre/sıralama kombinasyonları indekslenmiştir:
  - `machines(organization_id, archived_at, created_at)` — aktif/arşivlenmiş makine listesi ve sayfalama
  - `machines(organization_id, archived_at, status)` ve `machines(organization_id, archived_at, criticality)` — makine durum ve kritiklik filtreleri
  - `machines(organization_id, name)`, `machines(organization_id, serial_number)`, `machines(organization_id, location)` — makine arama sorguları
  - `faults(organization_id, status, created_at)` — aktif/kapanan arıza listeleri
  - `faults(organization_id, machine_id, created_at)` — makine bazlı arıza ve tekrar tespiti
  - `faults(organization_id, assigned_to_id, status)` — teknisyen iş kuyruğu
  - `faults(organization_id, priority, status)` — aciliyete göre sıralı görünüm
  - `maintenance_logs(organization_id, machine_id, performed_at)` — makine bakım geçmişi
  - `maintenance_plans(organization_id, is_active, next_due_at)` — yaklaşan/geciken bakım sorgusu
  - `notifications(organization_id, user_id, is_read, created_at)` — okunmamış bildirim listesi
  - `ai_analyses(organization_id, input_hash)` — aynı girdi için tekrar yapay zekâ çağrısını önleme
- Görsel boyutları (`width`, `height`) veritabanında saklanır; `next/image` ile düzen kayması (CLS) engellenir.

---

## 4. Enum Değerleri ve Türkçe Etiket Eşlemesi

Kod tarafındaki sabit eşlemeler `src/lib/domain-labels.ts` dosyasında tutulur.

### Kullanıcı Rolleri (`UserRole`)

| Enum Değeri  | Türkçe Etiket |
| ------------ | ------------- |
| `OPERATOR`   | Operatör      |
| `TECHNICIAN` | Teknisyen     |
| `ADMIN`      | Yönetici      |

### Arıza Kategorileri (`FaultCategory`)

| Enum Değeri  | Türkçe Etiket     |
| ------------ | ----------------- |
| `MECHANICAL` | Mekanik           |
| `ELECTRICAL` | Elektrik          |
| `HYDRAULIC`  | Hidrolik          |
| `PNEUMATIC`  | Pnömatik          |
| `SOFTWARE`   | Yazılım / Kontrol |
| `THERMAL`    | Isınma / Soğutma  |
| `OTHER`      | Diğer             |

### Bakım Türleri (`MaintenanceType`)

| Enum Değeri  | Türkçe Etiket     |
| ------------ | ----------------- |
| `CORRECTIVE` | Arıza Onarımı     |
| `PREVENTIVE` | Periyodik Bakım   |
| `INSPECTION` | Kontrol / Muayene |

### Yapay Zekâ Güven Seviyesi (`AiConfidenceLevel`)

| Enum Değeri | Türkçe Etiket |
| ----------- | ------------- |
| `LOW`       | Düşük Güven   |
| `MEDIUM`    | Orta Güven    |
| `HIGH`      | Yüksek Güven  |

---

## 5. Durum ve Aciliyet Renk / İkon Eşlemesi (Tasarım Sistemi Notu)

Erişilebilirlik (WCAG AA) gereği renk tek başına anlam taşımaz; her rozet metin etiketi ve önerilen ikon ile birlikte kullanılır. Renk değerleri `src/styles/tokens.css` içindeki CSS değişkenlerinden alınır (sabit renk yazılmaz).

### Makine Kritikliği (`MachineCriticality`)

| Enum Değeri | Türkçe Etiket | Tasarım Tokenı       | Önerilen İkon  |
| ----------- | ------------- | -------------------- | -------------- |
| `LOW`       | Düşük         | `--status-neutral`   | `ArrowDown`    |
| `MEDIUM`    | Orta          | `--status-info`      | `Minus`        |
| `HIGH`      | Yüksek        | `--status-warning`   | `ArrowUp`      |
| `CRITICAL`  | Kritik        | `--status-danger`    | `AlertOctagon` |

### Makine Durumu (`MachineStatus`)

| Enum Değeri      | Türkçe Etiket | Tasarım Tokenı       | Önerilen İkon  |
| ---------------- | ------------- | -------------------- | -------------- |
| `ACTIVE`         | Çalışıyor     | `--status-success`   | `CheckCircle2` |
| `FAULTY`         | Arızalı       | `--status-danger`    | `AlertOctagon` |
| `IN_MAINTENANCE` | Bakımda       | `--status-warning`   | `Wrench`       |
| `INACTIVE`       | Pasif         | `--foreground-muted` | `PauseCircle`  |

### Arıza Durumu (`FaultStatus`)

| Enum Değeri    | Türkçe Etiket     | Tasarım Tokenı       | Önerilen İkon  |
| -------------- | ----------------- | -------------------- | -------------- |
| `OPEN`         | Açık              | `--status-danger`    | `AlertCircle`  |
| `IN_PROGRESS`  | Müdahale Ediliyor | `--primary`          | `Wrench`       |
| `WAITING_PART` | Parça Bekliyor    | `--status-warning`   | `Clock`        |
| `RESOLVED`     | Çözüldü           | `--status-success`   | `CheckCircle2` |
| `CLOSED`       | Kapatıldı         | `--foreground-muted` | `Archive`      |

### Arıza Aciliyeti (`FaultPriority`)

| Enum Değeri | Türkçe Etiket | Tasarım Tokenı       | Önerilen İkon |
| ----------- | ------------- | -------------------- | ------------- |
| `LOW`       | Düşük         | `--foreground-muted` | `ArrowDown`   |
| `MEDIUM`    | Orta          | `--primary`          | `Minus`       |
| `HIGH`      | Yüksek        | `--status-warning`   | `ArrowUp`     |
| `CRITICAL`  | Kritik        | `--status-danger`    | `Flame`       |
