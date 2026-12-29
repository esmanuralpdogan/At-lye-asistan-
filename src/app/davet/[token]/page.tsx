import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AcceptInvitationForm } from "@/components/auth/accept-invitation-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { FormAlert } from "@/components/auth/form-alert";
import { RoleBadge } from "@/components/ui/role-badge";
import { USER_ROLE_DESCRIPTIONS } from "@/lib/roles";
import { db } from "@/server/db";
import { hashInvitationToken } from "@/server/invitation-tokens";

export const metadata: Metadata = {
  title: "İşletme Daveti",
  description: "Atölye Asistanı çalışan davet bağlantısı ile hesabınızı oluşturun.",
  robots: { index: false, follow: false },
};

type InvitePageProps = {
  params: Promise<{ token: string }>;
};

function safeDecodeToken(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return "";
  }
}

async function InvitationContent({ params }: InvitePageProps) {
  const { token } = await params;
  const cleanToken = safeDecodeToken(token);

  if (cleanToken.length < 20 || cleanToken.length > 256) {
    return (
      <AuthShell
        title="Davet Bağlantısı Geçersiz"
        description="Bağlantı eksik veya hatalı görünüyor."
        footer={
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş Sayfasına Dön
          </Link>
        }
      >
        <FormAlert
          variant="error"
          message="Davet bağlantısı geçersiz. İşletme yöneticinizden yeni bir davet bağlantısı isteyin."
        />
      </AuthShell>
    );
  }

  const tokenHash = hashInvitationToken(cleanToken);
  const invitation = await db.invitation.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      email: true,
      role: true,
      expiresAt: true,
      acceptedAt: true,
      revokedAt: true,
      organization: {
        select: {
          name: true,
          sector: true,
          isActive: true,
        },
      },
      invitedBy: {
        select: {
          fullName: true,
        },
      },
    },
  });

  if (!invitation || invitation.revokedAt) {
    return (
      <AuthShell
        title="Davet Geçersiz veya İptal Edildi"
        description="Bu davet bağlantısı artık kullanılamıyor."
        footer={
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş Sayfasına Dön
          </Link>
        }
      >
        <FormAlert
          variant="error"
          message="Bu davet bağlantısı geçersiz ya da yönetici tarafından iptal edilmiş. Yeni bir davet bağlantısı isteyebilirsiniz."
        />
      </AuthShell>
    );
  }

  if (invitation.acceptedAt) {
    return (
      <AuthShell
        title="Davet Daha Önce Kullanıldı"
        description="Bu davet bağlantısıyla hesap zaten oluşturulmuş."
        footer={
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş Yap
          </Link>
        }
      >
        <FormAlert
          variant="info"
          message="Hesabınız daha önce aktif edildi. E-posta adresiniz ve parolanızla giriş yapabilirsiniz."
        />
      </AuthShell>
    );
  }

  if (invitation.expiresAt <= new Date()) {
    return (
      <AuthShell
        title="Davet Süresi Doldu"
        description="Güvenlik nedeniyle davet bağlantıları sınırlı süre geçerlidir."
        footer={
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş Sayfasına Dön
          </Link>
        }
      >
        <FormAlert
          variant="error"
          message="Bu davet bağlantısının süresi dolmuş. İşletme yöneticinizden yeni bir davet bağlantısı göndermesini isteyin."
        />
      </AuthShell>
    );
  }

  if (!invitation.organization.isActive) {
    return (
      <AuthShell
        title="İşletme Hesabı Aktif Değil"
        description="Şu anda bu işletmeye katılım yapılamıyor."
      >
        <FormAlert
          variant="error"
          message="Bu işletme hesabı şu anda pasif durumda. Yöneticinizle iletişime geçin."
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="İşletmeye Katılın"
      description={`${invitation.invitedBy.fullName} sizi ${invitation.organization.name} ekibine davet etti.`}
      footer={
        <>
          Zaten hesabınız var mı?{" "}
          <Link href="/giris" className="font-semibold text-primary hover:underline">
            Giriş yapın
          </Link>
        </>
      }
    >
      <div className="mb-5 rounded-lg border border-border bg-surface-muted p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
              İşletme
            </p>
            <p className="mt-0.5 text-base font-semibold text-foreground">
              {invitation.organization.name}
            </p>
          </div>
          <RoleBadge role={invitation.role} />
        </div>
        <p className="mt-2.5 text-xs leading-5 text-foreground-muted">
          {USER_ROLE_DESCRIPTIONS[invitation.role]}
        </p>
      </div>

      <AcceptInvitationForm token={cleanToken} email={invitation.email} />
    </AuthShell>
  );
}

export default function InvitePage(props: InvitePageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col items-center justify-center bg-surface-muted px-4 py-12">
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 sm:p-8">
            <p className="text-sm text-foreground-muted">Davet bağlantısı doğrulanıyor...</p>
          </div>
        </div>
      }
    >
      <InvitationContent {...props} />
    </Suspense>
  );
}
