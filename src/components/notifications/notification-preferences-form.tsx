"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, Loader2, Mail, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { REMINDER_DAY_OPTIONS } from "@/lib/maintenance-schedule";
import type { NotificationPreferencesInput } from "@/lib/validation/notifications";
import { updateNotificationPreferencesAction } from "@/server/actions/notifications";

type NotificationPreferencesFormProps = {
  initialPreferences: NotificationPreferencesInput;
  userEmail: string;
};

export function NotificationPreferencesForm({
  initialPreferences,
  userEmail,
}: NotificationPreferencesFormProps) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<NotificationPreferencesInput>(initialPreferences);
  const [isPending, startTransition] = useTransition();

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await updateNotificationPreferencesAction(prefs);
        if (result.status === "success") {
          toast.success(result.message);
          router.refresh();
        } else {
          toast.error(result.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  };

  return (
    <Card id="tercihler" className="scroll-mt-24">
      <form onSubmit={handleSave}>
        <CardHeader className="border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <Bell aria-hidden="true" className="size-5" />
            <CardTitle>Bildirim Tercihlerim</CardTitle>
          </div>
          <CardDescription>
            Gereksiz bildirim gürültüsünü önlemek için hangi bakım ve arıza
            hatırlatmalarını hangi kanaldan almak istediğinizi belirleyin.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          {/* Uygulama İçi Bildirimler */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Bell aria-hidden="true" className="size-4 text-primary" />
              <span>Uygulama İçi Bildirimler (Zil)</span>
            </h3>

            <div className="divide-y divide-border rounded-xl border border-border bg-surface-muted/40">
              <div className="flex items-center justify-between gap-4 p-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="pref-inapp-due"
                    className="text-sm font-semibold text-foreground"
                  >
                    Yaklaşan periyodik bakımlar
                  </label>
                  <p className="text-xs text-foreground-muted">
                    Seçtiğiniz hatırlatma gün sayısı içine giren bakım planları için
                    bildirim alın.
                  </p>
                </div>
                <Switch
                  id="pref-inapp-due"
                  checked={prefs.inAppMaintenanceDue}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, inAppMaintenanceDue: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="pref-inapp-overdue"
                    className="text-sm font-semibold text-foreground"
                  >
                    Geciken periyodik bakımlar
                  </label>
                  <p className="text-xs text-foreground-muted">
                    Planlı tarihi geçmiş bakımlar için öncelikli uyarı alın.
                  </p>
                </div>
                <Switch
                  id="pref-inapp-overdue"
                  checked={prefs.inAppMaintenanceOverdue}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, inAppMaintenanceOverdue: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="pref-inapp-faults"
                    className="text-sm font-semibold text-foreground"
                  >
                    Arıza ve iş akışı bildirimleri
                  </label>
                  <p className="text-xs text-foreground-muted">
                    Size atanan veya takip ettiğiniz arızalarla ilgili bildirimleri
                    göster.
                  </p>
                </div>
                <Switch
                  id="pref-inapp-faults"
                  checked={prefs.inAppFaultAlerts}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, inAppFaultAlerts: checked }))
                  }
                />
              </div>
            </div>
          </div>

          {/* E-posta Bildirimleri */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Mail aria-hidden="true" className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 break-all">E-posta Bildirimleri ({userEmail})</span>
            </h3>

            <div className="divide-y divide-border rounded-xl border border-border bg-surface-muted/40">
              <div className="flex items-center justify-between gap-4 p-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="pref-email-master"
                    className="text-sm font-semibold text-foreground"
                  >
                    Günlük bakım özet e-postalarını aç
                  </label>
                  <p className="text-xs text-foreground-muted">
                    Kapatıldığında hiçbir periyodik bakım e-postası gönderilmez.
                  </p>
                </div>
                <Switch
                  id="pref-email-master"
                  checked={prefs.emailEnabled}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, emailEnabled: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="pref-email-due"
                    className="text-sm font-semibold text-foreground"
                  >
                    Yaklaşan bakım hatırlatma e-postası
                  </label>
                  <p className="text-xs text-foreground-muted">
                    Her bakım döngüsü için yalnızca bir kez hatırlatma gönderilir.
                  </p>
                </div>
                <Switch
                  id="pref-email-due"
                  disabled={!prefs.emailEnabled}
                  checked={prefs.emailMaintenanceDue}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, emailMaintenanceDue: checked }))
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div className="space-y-0.5">
                  <label
                    htmlFor="pref-email-overdue"
                    className="text-sm font-semibold text-foreground"
                  >
                    Geciken bakım uyarı e-postası
                  </label>
                  <p className="text-xs text-foreground-muted">
                    Plan tarihi geçen makineler tek özet e-postada bildirilir.
                  </p>
                </div>
                <Switch
                  id="pref-email-overdue"
                  disabled={!prefs.emailEnabled}
                  checked={prefs.emailMaintenanceOverdue}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({ ...prev, emailMaintenanceOverdue: checked }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Hatırlatma Süresi */}
          <div className="space-y-2.5">
            <div>
              <p className="text-sm font-semibold text-foreground">
                Yaklaşan Bakım Hatırlatma Süresi
              </p>
              <p className="text-xs text-foreground-muted">
                Planlı bakım tarihinden kaç gün önce &ldquo;Yaklaşan&rdquo; uyarısı
                almak istersiniz?
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {REMINDER_DAY_OPTIONS.map((option) => {
                const selected = prefs.reminderDaysBefore === option.days;
                return (
                  <button
                    key={option.days}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setPrefs((prev) => ({
                        ...prev,
                        reminderDaysBefore: option.days,
                      }))
                    }
                    className={
                      selected
                        ? "min-h-11 rounded-lg border border-primary bg-primary/12 px-3.5 text-sm font-semibold text-primary"
                        : "min-h-11 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground hover:bg-surface-muted"
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Güvenlik Notu */}
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface-muted/60 p-3.5 text-xs leading-5 text-foreground-muted">
            <ShieldCheck
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-status-success"
            />
            <p>
              Güvenlik gereği gönderilen e-postalarda seri numarası, maliyet gibi hassas
              işletme verileri ve doğrudan oturum açan bağlantılar yer almaz. Aynı bakım
              döngüsü için tekrar bildirim gönderilmez.
            </p>
          </div>
        </CardContent>

        <CardFooter className="justify-end border-t border-border">
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Save aria-hidden="true" className="size-4" />
            )}
            <span>Tercihleri Kaydet</span>
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
