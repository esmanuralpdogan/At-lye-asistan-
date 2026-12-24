import type {
  AiConfidenceLevel,
  AiFeedbackRating,
  FaultCategory,
  FaultPriority,
  FaultStatus,
  MachineCriticality,
  MachineStatus,
  MaintenanceType,
  MediaType,
  NotificationType,
  UserRole,
} from "@/generated/prisma/enums";

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  OPERATOR: "Operatör",
  TECHNICIAN: "Teknisyen",
  ADMIN: "Yönetici",
};

export const MACHINE_STATUS_LABELS: Record<MachineStatus, string> = {
  ACTIVE: "Çalışıyor",
  FAULTY: "Arızalı",
  IN_MAINTENANCE: "Bakımda",
  INACTIVE: "Pasif",
};

export const MACHINE_CRITICALITY_LABELS: Record<MachineCriticality, string> = {
  LOW: "Düşük",
  MEDIUM: "Orta",
  HIGH: "Yüksek",
  CRITICAL: "Kritik",
};

export const MACHINE_CRITICALITY_DESCRIPTIONS: Record<MachineCriticality, string> = {
  LOW: "Duruşu üretimi doğrudan aksatmaz, yedeklenebilir ekipman.",
  MEDIUM: "Standart üretim ekipmanı, planlı müdahale ile yönetilir.",
  HIGH: "Ana üretim hattında yer alır, duruşu verimi belirgin düşürür.",
  CRITICAL: "Darboğaz makinesi, duruşu üretimi durdurur; öncelikli müdahale gerekir.",
};

export const FAULT_CATEGORY_LABELS: Record<FaultCategory, string> = {
  MECHANICAL: "Mekanik",
  ELECTRICAL: "Elektrik",
  HYDRAULIC: "Hidrolik",
  PNEUMATIC: "Pnömatik",
  SOFTWARE: "Yazılım / Kontrol",
  THERMAL: "Isınma / Soğutma",
  OTHER: "Diğer",
};

export const FAULT_PRIORITY_LABELS: Record<FaultPriority, string> = {
  LOW: "Düşük",
  MEDIUM: "Orta",
  HIGH: "Yüksek",
  CRITICAL: "Kritik",
};

export const FAULT_STATUS_LABELS: Record<FaultStatus, string> = {
  OPEN: "Açık",
  INVESTIGATING: "İnceleniyor",
  IN_PROGRESS: "Çözülüyor",
  RESOLVED: "Çözüldü",
  CLOSED: "Kapalı",
};

export const AI_FEEDBACK_RATING_LABELS: Record<AiFeedbackRating, string> = {
  HELPFUL: "Faydalı",
  NOT_HELPFUL: "Faydalı Değil",
};

export const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  IMAGE: "Fotoğraf",
  AUDIO: "Ses Kaydı",
};

export const AI_CONFIDENCE_LABELS: Record<AiConfidenceLevel, string> = {
  LOW: "Düşük Güven",
  MEDIUM: "Orta Güven",
  HIGH: "Yüksek Güven",
};

export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceType, string> = {
  CORRECTIVE: "Arıza Onarımı",
  PREVENTIVE: "Periyodik Bakım",
  INSPECTION: "Kontrol / Muayene",
};

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  FAULT_CREATED: "Yeni Arıza Bildirimi",
  FAULT_ASSIGNED: "Arıza Atandı",
  FAULT_STATUS_CHANGED: "Arıza Durumu Değişti",
  RECURRING_FAULT: "Tekrar Eden Arıza Uyarısı",
  MAINTENANCE_DUE: "Yaklaşan Periyodik Bakım",
  MAINTENANCE_OVERDUE: "Geciken Periyodik Bakım",
};
