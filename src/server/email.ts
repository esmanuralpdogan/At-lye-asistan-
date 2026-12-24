import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { formatDateTr } from "@/lib/format";

export type EmailSendResult =
  | { delivered: true; provider: "resend" | "dev-outbox"; id: string }
  | { delivered: false; provider: "resend" | "unconfigured"; error: string };

export type MaintenanceReminderEmailItem = {
  machineCode: string;
  machineName: string;
  planTitle: string;
  nextDueAtIso: string;
  isOverdue: boolean;
  daysDelta: number;
};

type RawEmailPayload = {
  to: string;
  subject: string;
  html: string;
  text: string;
  tag: string;
};

const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_REQUEST_TIMEOUT_MS = 10_000;

function getAppBaseUrl(): string {
  const raw = process.env.APP_URL?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isEmailProviderConfigured(): boolean {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return Boolean(apiKey && from);
}

/**
 * Tek merkezli sunucu e-posta gönderici.
 * - `RESEND_API_KEY` ve `EMAIL_FROM` tanımlıysa Resend HTTP API ile gönderir.
 * - Yerel geliştirmede (NODE_ENV !== "production") anahtar tanımlı değilse
 *   `.next/dev-emails/` altına önizleme JSON dosyası yazar; hassas veri loglamaz.
 */
async function dispatchEmail(payload: RawEmailPayload): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (apiKey && from) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), EMAIL_REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [payload.to],
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          delivered: false,
          provider: "resend",
          error: `E-posta sağlayıcısı HTTP ${response.status} döndürdü.`,
        };
      }

      const body = (await response.json().catch(() => null)) as { id?: string } | null;
      return {
        delivered: true,
        provider: "resend",
        id: typeof body?.id === "string" ? body.id : `resend-${Date.now()}`,
      };
    } catch {
      return {
        delivered: false,
        provider: "resend",
        error: "E-posta sağlayıcısına ulaşılamadı.",
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  if (process.env.NODE_ENV !== "production") {
    const outboxDir = path.join(process.cwd(), ".next", "dev-emails");
    await mkdir(outboxDir, { recursive: true });
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const safeTag = payload.tag.replace(/[^a-z0-9_-]/gi, "_");
    const filePath = path.join(outboxDir, `${safeTag}-${id}.json`);

    await writeFile(
      filePath,
      JSON.stringify(
        {
          id,
          provider: "dev-outbox",
          from: from || "Atölye Asistanı <dev@localhost>",
          to: payload.to,
          subject: payload.subject,
          text: payload.text,
          html: payload.html,
          createdAt: new Date().toISOString(),
        },
        null,
        2
      ),
      "utf8"
    );

    return {
      delivered: true,
      provider: "dev-outbox",
      id,
    };
  }

  return {
    delivered: false,
    provider: "unconfigured",
    error: "E-posta sağlayıcısı (RESEND_API_KEY / EMAIL_FROM) yapılandırılmadı.",
  };
}

/**
 * Periyodik bakım hatırlatma özeti e-postası gönderir.
 *
 * Güvenlik kuralları:
 * - E-postada hassas veri (seri numarası, maliyet, gizli notlar, kişisel telefon vb.) bulunmaz.
 * - Doğrudan oturum açan / token içeren bağlantı bulunmaz; kullanıcı normal giriş ekranından ilerler.
 */
export async function sendMaintenanceReminderDigestEmail(params: {
  toEmail: string;
  recipientFirstName: string;
  organizationName: string;
  items: ReadonlyArray<MaintenanceReminderEmailItem>;
}): Promise<EmailSendResult> {
  if (params.items.length === 0) {
    return {
      delivered: false,
      provider: isEmailProviderConfigured() ? "resend" : "unconfigured",
      error: "Gönderilecek bakım hatırlatması bulunmuyor.",
    };
  }

  const overdueItems = params.items.filter((item) => item.isOverdue);
  const upcomingItems = params.items.filter((item) => !item.isOverdue);

  const baseUrl = getAppBaseUrl();
  const maintenanceUrl = `${baseUrl}/panel/bakim`;
  const preferencesUrl = `${baseUrl}/panel/bildirimler`;

  const subjectParts: string[] = [];
  if (overdueItems.length > 0) {
    subjectParts.push(`${overdueItems.length} geciken`);
  }
  if (upcomingItems.length > 0) {
    subjectParts.push(`${upcomingItems.length} yaklaşan`);
  }
  const subject = `Periyodik Bakım Hatırlatması (${subjectParts.join(", ")}) — Atölye Asistanı`;

  const formatItemStatus = (item: MaintenanceReminderEmailItem): string => {
    if (item.isOverdue) {
      return `${Math.max(1, item.daysDelta)} gün gecikti`;
    }
    if (item.daysDelta === 0) {
      return "Bugün yapılmalı";
    }
    return `${item.daysDelta} gün kaldı`;
  };

  const textLines: string[] = [
    `Merhaba ${params.recipientFirstName},`,
    "",
    `${params.organizationName} için dikkatinizi gerektiren periyodik bakım planları:`,
    "",
  ];

  for (const item of params.items) {
    textLines.push(
      `- [${item.machineCode}] ${item.machineName} — ${item.planTitle} | Tarih: ${formatDateTr(item.nextDueAtIso)} (${formatItemStatus(item)})`
    );
  }

  textLines.push(
    "",
    `Bakım planlarını görüntülemek için uygulamaya giriş yapın: ${maintenanceUrl}`,
    `Bildirim tercihlerinizi düzenlemek için: ${preferencesUrl}`,
    "",
    "Not: Güvenliğiniz için bu e-posta doğrudan oturum açma bağlantısı veya hassas işletme verisi içermez."
  );

  const renderSectionHtml = (
    heading: string,
    accentColor: string,
    sectionItems: ReadonlyArray<MaintenanceReminderEmailItem>
  ): string => {
    if (sectionItems.length === 0) return "";
    const rows = sectionItems
      .map((item) => {
        const statusLabel = formatItemStatus(item);
        return `
          <tr>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">
              <strong>${escapeHtml(item.machineCode)}</strong> — ${escapeHtml(item.machineName)}<br />
              <span style="color:#475569;font-size:13px;">${escapeHtml(item.planTitle)}</span>
            </td>
            <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;white-space:nowrap;text-align:right;">
              <div>${escapeHtml(formatDateTr(item.nextDueAtIso))}</div>
              <div style="font-weight:600;color:${accentColor};">${escapeHtml(statusLabel)}</div>
            </td>
          </tr>`;
      })
      .join("");

    return `
      <h2 style="margin:20px 0 8px;font-size:15px;color:${accentColor};">${escapeHtml(heading)}</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
        <tbody>${rows}</tbody>
      </table>`;
  };

  const html = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f3f5f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:24px;">
    <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.04em;">Atölye Asistanı</p>
    <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#0f172a;">Periyodik Bakım Hatırlatması</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
      Merhaba <strong>${escapeHtml(params.recipientFirstName)}</strong>, ${escapeHtml(params.organizationName)} bünyesinde planlı bakım zamanı gelen veya geciken makineler aşağıdadır.
    </p>

    ${renderSectionHtml("Geciken Bakımlar", "#b91c1c", overdueItems)}
    ${renderSectionHtml("Yaklaşan Bakımlar", "#b45309", upcomingItems)}

    <div style="margin:24px 0 16px;">
      <a href="${escapeHtml(maintenanceUrl)}" style="display:inline-block;background-color:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:8px;">
        Periyodik Bakımları Aç
      </a>
    </div>

    <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
    <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
      Güvenliğiniz için bu e-posta doğrudan oturum açma bağlantısı veya hassas işletme bilgisi içermez.
      Bildirim sıklığını değiştirmek için <a href="${escapeHtml(preferencesUrl)}" style="color:#1d4ed8;">Bildirim Tercihleri</a> sayfasını kullanabilirsiniz.
    </p>
  </div>
</body>
</html>`;

  return dispatchEmail({
    to: params.toEmail,
    subject,
    html,
    text: textLines.join("\n"),
    tag: "maintenance-reminder",
  });
}

/**
 * Parola sıfırlama bağlantısı için Resend gönderimi (Faz 3'ten kalan entegrasyon noktası).
 * Not: Bu fonksiyon yalnızca kullanıcı kendi isteğiyle parola sıfırlama talep ettiğinde çağrılır.
 */
export async function sendPasswordResetEmail(
  toEmail: string,
  resetUrl: string
): Promise<EmailSendResult> {
  const subject = "Parola Sıfırlama Talebi — Atölye Asistanı";
  const text = [
    "Merhaba,",
    "",
    "Atölye Asistanı hesabınız için parola sıfırlama talebi alındı.",
    "Yeni parola belirlemek için aşağıdaki tek kullanımlık bağlantıyı kullanabilirsiniz (1 saat geçerlidir):",
    resetUrl,
    "",
    "Bu talebi siz oluşturmadıysanız bu e-postayı yok sayabilirsiniz.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="tr">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px;background-color:#f3f5f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #cbd5e1;border-radius:12px;padding:24px;">
    <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#1d4ed8;text-transform:uppercase;">Atölye Asistanı</p>
    <h1 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Parola Sıfırlama Talebi</h1>
    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
      Hesabınız için parola sıfırlama talebi alındı. Bağlantı 1 saat boyunca geçerlidir.
    </p>
    <a href="${escapeHtml(resetUrl)}" style="display:inline-block;background-color:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:8px;">
      Parolamı Sıfırla
    </a>
    <p style="margin:18px 0 0;font-size:12px;color:#64748b;">
      Bu talebi siz oluşturmadıysanız hesabınız güvendedir; bu e-postayı yok sayabilirsiniz.
    </p>
  </div>
</body>
</html>`;

  return dispatchEmail({
    to: toEmail,
    subject,
    html,
    text,
    tag: "password-reset",
  });
}
