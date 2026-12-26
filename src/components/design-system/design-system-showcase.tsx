"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  Keyboard,
  Plus,
  Search,
  Settings,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  FaultPriority,
  FaultStatus,
  MachineStatus,
  UserRole,
} from "@/generated/prisma/enums";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { RoleBadge } from "@/components/ui/role-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/sonner";
import {
  FaultPriorityBadge,
  FaultStatusBadge,
  MachineStatusBadge,
} from "@/components/ui/status-badges";
import { UserStatusBadge } from "@/components/ui/user-status-badge";

const COLOR_SWATCHES = [
  { name: "Ana Yüzey", token: "--surface", className: "bg-surface border border-border" },
  { name: "İkincil Yüzey", token: "--surface-muted", className: "bg-surface-muted border border-border" },
  { name: "Birincil", token: "--primary", className: "bg-primary" },
  { name: "İkincil", token: "--secondary", className: "bg-secondary border border-border" },
  { name: "Bilgi", token: "--status-info", className: "bg-status-info" },
  { name: "Başarı", token: "--status-success", className: "bg-status-success" },
  { name: "Uyarı", token: "--status-warning", className: "bg-status-warning" },
  { name: "Tehlike", token: "--status-danger", className: "bg-status-danger" },
] as const;

export function DesignSystemShowcase() {
  const [sampleMachineCode, setSampleMachineCode] = useState("CNC-04");
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-8">
      {/* Üst Başlık ve Tema Seçici */}
      <header className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-6 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-primary">Atölye Asistanı Tasarım Sistemi</p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Ortak Bileşenler ve Tema Önizlemesi
          </h1>
          <p className="max-w-prose text-sm leading-6 text-foreground-muted">
            Tüm ortak bileşenler en az 44px dokunma hedefi, WCAG AA kontrastı, klavye odak halkası
            ve açık/koyu tema uyumluluğu ile hazırlanmıştır.
          </p>
        </div>

        <div className="shrink-0">
          <ThemeToggle variant="segmented" />
        </div>
      </header>

      {/* Renk Paleti ve Tipografi */}
      <section aria-labelledby="section-tokens" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="section-tokens">Renk Token&apos;ları</h2>
            </CardTitle>
            <CardDescription>
              Tüm renkler CSS değişkenlerinden gelir; açık ve koyu temada otomatik uyarlanır.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {COLOR_SWATCHES.map((swatch) => (
                <div
                  key={swatch.token}
                  className="rounded-lg border border-border bg-surface-muted/50 p-2.5"
                >
                  <div className={`h-10 w-full rounded-md ${swatch.className}`} />
                  <p className="mt-2 text-xs font-semibold text-foreground">{swatch.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">{swatch.token}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tipografi ve Odak Halkası</CardTitle>
            <CardDescription>
              Geist Sans gövde yazısı, Geist Mono teknik kodlar ve klavye ile gezinme desteği.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-2xl font-semibold tracking-tight text-foreground">
                Başlık 1 — CNC Torna Hattı
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                Başlık 2 — Günlük Bakım Özeti
              </p>
              <p className="mt-1 text-base leading-6 text-foreground-muted">
                Gövde metni (16px): Atölye ortamında telefondan tek elle okunabilecek netlik ve
                satır aralığı.
              </p>
              <p className="mt-1 font-mono text-sm text-foreground">
                Makine Kodu: CNC-2026-04 • QR: ATLY-9482
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted p-3 text-sm text-foreground-muted">
              <Keyboard aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <p>
                Klavye testi için <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground">Tab</kbd> tuşuyla
                gezin; ilk durakta &ldquo;Ana içeriğe geç&rdquo; bağlantısı ve her bileşende net odak
                halkası görünür.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Butonlar */}
      <section aria-labelledby="section-buttons">
        <Card>
          <CardHeader>
            <CardTitle id="section-buttons">Butonlar (Button)</CardTitle>
            <CardDescription>
              En az 44px dokunma hedefi, eldivenli saha kullanımı için 48px büyük birincil boyut.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button>
                <Plus aria-hidden="true" />
                <span>Arıza Bildir</span>
              </Button>
              <Button variant="secondary">İkincil Eylem</Button>
              <Button variant="outline">
                <Settings aria-hidden="true" />
                <span>Ayarlar</span>
              </Button>
              <Button variant="ghost">Vazgeç</Button>
              <Button variant="destructive">
                <Trash2 aria-hidden="true" />
                <span>Arşivle</span>
              </Button>
              <Button variant="link">Bağlantı Butonu</Button>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button size="sm" variant="outline">
                Kompakt (44px)
              </Button>
              <Button size="default">Standart (44px)</Button>
              <Button size="lg">
                <Wrench aria-hidden="true" />
                <span>Büyük Saha Butonu (48px)</span>
              </Button>
              <Button size="icon" variant="outline" aria-label="Bildirimleri aç">
                <Bell aria-hidden="true" />
              </Button>
              <Button disabled>Devre Dışı</Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Form Girişleri */}
      <section aria-labelledby="section-inputs">
        <Card>
          <CardHeader>
            <CardTitle id="section-inputs">Form Alanları (Input)</CardTitle>
            <CardDescription>
              Görünür etiket, mobilde 16px yazı boyutu, alan altı hata mesajı ve devre dışı durum.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="space-y-2">
                <label
                  htmlFor="demo-machine-code"
                  className="block text-sm font-medium text-foreground"
                >
                  Makine Kodu
                </label>
                <Input
                  id="demo-machine-code"
                  value={sampleMachineCode}
                  onChange={(event) => setSampleMachineCode(event.target.value)}
                  placeholder="Örn. CNC-04"
                />
                <p className="text-xs text-muted-foreground">
                  Girilen değer güvenli biçimde kaçışlanır: <span className="font-mono">{sampleMachineCode || "—"}</span>
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="demo-error-input"
                  className="block text-sm font-medium text-foreground"
                >
                  Hatalı Alan Örneği
                </label>
                <Input
                  id="demo-error-input"
                  defaultValue="abc"
                  aria-invalid="true"
                  aria-describedby="demo-error-help"
                />
                <p id="demo-error-help" className="text-xs font-medium text-status-danger">
                  Lütfen geçerli bir makine seri numarası girin.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="demo-disabled-input"
                  className="block text-sm font-medium text-foreground"
                >
                  Salt Okunur / Devre Dışı
                </label>
                <Input id="demo-disabled-input" defaultValue="Ana Üretim Holü" disabled />
                <p className="text-xs text-muted-foreground">
                  Yalnızca yönetici tarafından değiştirilebilir.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Aciliyet, Durum ve Rol Rozetleri */}
      <section aria-labelledby="section-badges">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="section-badges">Aciliyet, Durum ve Rol Rozetleri</h2>
            </CardTitle>
            <CardDescription>
              Renk tek başına anlam taşımaz; her rozet renk token&apos;ı, ikon ve Türkçe etiketle
              birlikte sunulur.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Arıza Aciliyeti</h3>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                <FaultPriorityBadge priority={FaultPriority.LOW} />
                <FaultPriorityBadge priority={FaultPriority.MEDIUM} />
                <FaultPriorityBadge priority={FaultPriority.HIGH} />
                <FaultPriorityBadge priority={FaultPriority.CRITICAL} />
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-foreground">Arıza Durumu</h3>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                <FaultStatusBadge status={FaultStatus.OPEN} />
                <FaultStatusBadge status={FaultStatus.INVESTIGATING} />
                <FaultStatusBadge status={FaultStatus.IN_PROGRESS} />
                <FaultStatusBadge status={FaultStatus.RESOLVED} />
                <FaultStatusBadge status={FaultStatus.CLOSED} />
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-foreground">Makine Durumu</h3>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                <MachineStatusBadge status={MachineStatus.ACTIVE} />
                <MachineStatusBadge status={MachineStatus.FAULTY} />
                <MachineStatusBadge status={MachineStatus.IN_MAINTENANCE} />
                <MachineStatusBadge status={MachineStatus.INACTIVE} />
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <h3 className="text-sm font-semibold text-foreground">Roller, Hesap ve Genel Rozetler</h3>
              <div className="mt-2.5 flex flex-wrap gap-2.5">
                <RoleBadge role={UserRole.ADMIN} />
                <RoleBadge role={UserRole.TECHNICIAN} />
                <RoleBadge role={UserRole.OPERATOR} />
                <UserStatusBadge isActive />
                <UserStatusBadge isActive={false} />
                <Badge variant="default">Birincil</Badge>
                <Badge variant="secondary">İkincil</Badge>
                <Badge variant="outline">Çerçeveli</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Dialog ve Toast */}
      <section aria-labelledby="section-overlays" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle id="section-overlays">İletişim Kutusu (Dialog)</CardTitle>
            <CardDescription>
              Odak tuzağı, Escape ile kapatma ve 44x44px kapatma butonu ile erişilebilir onay
              akışları.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <AlertTriangle aria-hidden="true" />
                  <span>Örnek Onay Diyaloğunu Aç</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Makineyi Arşivlemek İstiyor musunuz?</DialogTitle>
                  <DialogDescription>
                    <strong>CNC-04 Freze</strong> makinesi aktif listeden kaldırılır; geçmiş bakım
                    kayıtları korunur ve istediğiniz zaman geri alabilirsiniz.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Vazgeç</Button>
                  </DialogClose>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      setConfirmOpen(false);
                      toast.success("Makine arşivlendi", {
                        description: "CNC-04 Freze kaydı arşiv listesine taşındı.",
                      });
                    }}
                  >
                    Evet, Arşivle
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bildirimler (Toast)</CardTitle>
            <CardDescription>
              Her işlem sonrası sade Türkçe başarı, bilgi, uyarı ve hata geri bildirimi.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            <Button
              variant="outline"
              onClick={() =>
                toast.success("Arıza kaydı oluşturuldu", {
                  description: "Teknisyen ekibine anlık bildirim gönderildi.",
                })
              }
            >
              <CheckCircle2 aria-hidden="true" className="text-status-success" />
              <span>Başarı</span>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast.info("Periyodik bakım yaklaşıyor", {
                  description: "Hidrolik Pres #2 için 3 gün kaldı.",
                })
              }
            >
              <Info aria-hidden="true" className="text-status-info" />
              <span>Bilgi</span>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast.warning("Yedek parça bekleniyor", {
                  description: "Rulman siparişi onay bekliyor.",
                })
              }
            >
              <AlertTriangle aria-hidden="true" className="text-status-warning" />
              <span>Uyarı</span>
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                toast.error("Bağlantı kurulamadı", {
                  description: "Form taslağınız korundu; lütfen tekrar deneyin.",
                })
              }
            >
              <Trash2 aria-hidden="true" className="text-status-danger" />
              <span>Hata</span>
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Kart Örneği + Skeleton + EmptyState */}
      <section aria-labelledby="section-states" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle id="section-states">Örnek Kart (Card)</CardTitle>
            <CardDescription>CNC Torna #1 — Ana Üretim Holü</CardDescription>
            <CardAction>
              <MachineStatusBadge status={MachineStatus.FAULTY} />
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <FaultPriorityBadge priority={FaultPriority.CRITICAL} />
              <FaultStatusBadge status={FaultStatus.IN_PROGRESS} />
            </div>
            <p className="text-sm leading-6 text-foreground-muted">
              İş mili sıcaklığı 85°C üzerine çıktı. Soğutma pompası kontrol ediliyor.
            </p>
          </CardContent>
          <CardFooter className="justify-between">
            <span className="font-mono text-xs text-muted-foreground">Son işlem: 12 dk önce</span>
            <Button
              size="sm"
              onClick={() =>
                toast.info("Örnek aksiyon", {
                  description: "Makine detay akışı Faz 6 ve Faz 11 kapsamında eklenecektir.",
                })
              }
            >
              Detayı İncele
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Yükleniyor Durumu (Skeleton)</CardTitle>
            <CardDescription>
              Veri gelirken düzen kaymasını önleyen iskelet yer tutucuları.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-20 w-full rounded-lg" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Boş Durum */}
      <section aria-labelledby="section-empty">
        <h2 id="section-empty" className="mb-3 text-lg font-semibold text-foreground">
          Boş Durum (EmptyState)
        </h2>
        <EmptyState
          icon={Search}
          title="Henüz açık arıza kaydı bulunmuyor"
          description="Tüm makineleriniz normal çalışıyor görünüyor. Yeni bir arıza fark ettiğinizde hızlıca bildirim oluşturabilirsiniz."
          action={
            <Button
              size="lg"
              onClick={() =>
                toast.success("Örnek bildirim başlatıldı", {
                  description: "Gerçek arıza bildirim akışı Faz 8 kapsamında eklenecektir.",
                })
              }
            >
              <Plus aria-hidden="true" />
              <span>Yeni Arıza Bildir</span>
            </Button>
          }
        />
      </section>
    </div>
  );
}
