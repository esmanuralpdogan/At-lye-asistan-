"use server";

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { UserRole } from "@/generated/prisma/enums";
import { USER_ROLE_LABELS } from "@/lib/domain-labels";
import {
  createInvitationSchema,
  revokeInvitationSchema,
  toggleUserActiveSchema,
  updateUserRoleSchema,
} from "@/lib/validation/users";
import { AuthorizationError } from "@/server/authorization";
import { db } from "@/server/db";
import {
  buildInvitationUrl,
  generateInvitationToken,
  getInvitationExpiryDate,
} from "@/server/invitation-tokens";
import { logger } from "@/server/logger";
import { checkPersistentRateLimit } from "@/server/rate-limit";
import { assertRoleWithTenantDb } from "@/server/tenant-db";

export type InviteActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  inviteUrl?: string;
  inviteEmail?: string;
  inviteRole?: UserRole;
  values?: {
    email: string;
    role: string;
  };
};

export type UserMutationResult = {
  status: "success" | "error";
  message: string;
};

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function saveDevInvitationPreview(
  email: string,
  role: UserRole,
  inviteUrl: string
): Promise<void> {
  if (process.env.NODE_ENV !== "development") {
    return;
  }
  const previewPath = path.join(process.cwd(), ".next", "dev-invitation.json");
  await mkdir(path.dirname(previewPath), { recursive: true });
  await writeFile(
    previewPath,
    JSON.stringify(
      {
        email,
        role,
        inviteUrl,
        createdAt: new Date().toISOString(),
      },
      null,
      2
    ),
    "utf8"
  );
}

export async function createInvitationAction(
  _prevState: InviteActionState,
  formData: FormData
): Promise<InviteActionState> {
  const rawValues = {
    email: getStringField(formData, "email"),
    role: getStringField(formData, "role") || UserRole.OPERATOR,
  };

  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return {
        status: "error",
        message: error.message,
        values: rawValues,
      };
    }
    return {
      status: "error",
      message: "Oturum doğrulanamadı. Lütfen tekrar giriş yapın.",
      values: rawValues,
    };
  }

  const rateCheck = await checkPersistentRateLimit(`invite:${session.user.organizationId}`, {
    max: 20,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla davet oluşturuldu. Lütfen birkaç dakika sonra tekrar deneyin.",
      values: rawValues,
    };
  }

  const parsed = createInvitationSchema.safeParse(rawValues);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen geçerli bir e-posta adresi ve rol seçin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: rawValues,
    };
  }

  const { email, role } = parsed.data;

  try {
    // E-posta sistem genelinde tekil olduğu için mevcut hesap kontrolü
    const existingUser = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        organizationId: true,
      },
    });

    if (existingUser) {
      return {
        status: "error",
        message:
          "Bu e-posta adresi için davet oluşturulamadı. Adres sistemde zaten kayıtlı olabilir.",
        values: rawValues,
      };
    }

    const { rawToken, tokenHash } = generateInvitationToken();
    const expiresAt = getInvitationExpiryDate();
    const now = new Date();

    // Aynı işletme içinde aynı e-posta için bekleyen eski davetleri geçersiz kıl
    await tenantDb.invitation.updateMany({
      where: {
        email,
        acceptedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    await tenantDb.invitation.create({
      data: {
        organizationId: session.user.organizationId,
        email,
        role,
        tokenHash,
        invitedById: session.user.id,
        expiresAt,
      },
    });

    const inviteUrl = buildInvitationUrl(rawToken);
    await saveDevInvitationPreview(email, role, inviteUrl);

    revalidatePath("/panel/kullanicilar");
    revalidatePath("/panel");

    return {
      status: "success",
      message: `${email} için ${USER_ROLE_LABELS[role]} davet bağlantısı oluşturuldu. Bağlantıyı kopyalayıp çalışanınızla paylaşabilirsiniz.`,
      inviteUrl,
      inviteEmail: email,
      inviteRole: role,
    };
  } catch (error) {
    logger.error("users.invitation_create_failed", { error });
    return {
      status: "error",
      message: "Davet bağlantısı oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.",
      values: rawValues,
    };
  }
}

export async function revokeInvitationAction(invitationId: string): Promise<UserMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Yetki doğrulanamadı." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `invite-revoke:${session.user.organizationId}:${session.user.id}`,
    {
      max: 30,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla davet iptal işlemi yapıldı. Lütfen biraz bekleyin.",
    };
  }

  const parsed = revokeInvitationSchema.safeParse({ invitationId });
  if (!parsed.success) {
    return { status: "error", message: "Geçersiz davet bilgisi." };
  }

  try {
    const updated = await tenantDb.invitation.updateMany({
      where: {
        id: parsed.data.invitationId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    if (updated.count === 0) {
      return {
        status: "error",
        message: "Davet bulunamadı veya daha önce iptal edilmiş.",
      };
    }

    revalidatePath("/panel/kullanicilar");
    revalidatePath("/panel");

    return {
      status: "success",
      message: "Davet bağlantısı iptal edildi.",
    };
  } catch (error) {
    logger.error("users.invitation_revoke_failed", { error });
    return {
      status: "error",
      message: "Davet iptal edilirken bir hata oluştu.",
    };
  }
}

export async function updateUserRoleAction(
  userId: string,
  role: UserRole
): Promise<UserMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Yetki doğrulanamadı." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `user-role-update:${session.user.organizationId}:${session.user.id}`,
    {
      max: 30,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla rol güncelleme işlemi yapıldı. Lütfen biraz bekleyin.",
    };
  }

  const parsed = updateUserRoleSchema.safeParse({ userId, role });
  if (!parsed.success) {
    return { status: "error", message: "Geçersiz kullanıcı veya rol bilgisi." };
  }

  if (parsed.data.userId === session.user.id) {
    return {
      status: "error",
      message: "Güvenlik nedeniyle kendi yönetici rolünüzü değiştiremezsiniz.",
    };
  }

  try {
    const targetUser = await tenantDb.user.findUnique({
      where: { id: parsed.data.userId },
      select: {
        id: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!targetUser) {
      return {
        status: "error",
        message: "Kullanıcı işletmenizde bulunamadı.",
      };
    }

    if (targetUser.role === parsed.data.role) {
      return {
        status: "success",
        message: `${targetUser.fullName} zaten ${USER_ROLE_LABELS[parsed.data.role]} rolünde.`,
      };
    }

    const roleUpdateOutcome = await db.$transaction(
      async (tx) => {
        if (
          targetUser.role === UserRole.ADMIN &&
          parsed.data.role !== UserRole.ADMIN &&
          targetUser.isActive
        ) {
          const activeAdminCount = await tx.user.count({
            where: {
              organizationId: session.user.organizationId,
              role: UserRole.ADMIN,
              isActive: true,
            },
          });

          if (activeAdminCount <= 1) {
            return "last_admin" as const;
          }
        }

        const updated = await tx.user.updateMany({
          where: {
            id: targetUser.id,
            organizationId: session.user.organizationId,
          },
          data: { role: parsed.data.role },
        });
        return updated.count === 1 ? ("ok" as const) : ("not_found" as const);
      },
      { isolationLevel: "Serializable" }
    );

    if (roleUpdateOutcome === "last_admin") {
      return {
        status: "error",
        message: "İşletmede en az bir aktif yönetici bulunmalıdır.",
      };
    }
    if (roleUpdateOutcome === "not_found") {
      return {
        status: "error",
        message: "Kullanıcı işletmenizde bulunamadı.",
      };
    }

    revalidatePath("/panel/kullanicilar");
    revalidatePath("/panel");

    return {
      status: "success",
      message: `${targetUser.fullName} kullanıcısının rolü ${USER_ROLE_LABELS[parsed.data.role]} olarak güncellendi.`,
    };
  } catch (error) {
    logger.error("users.role_update_failed", { error });
    return {
      status: "error",
      message: "Rol güncellenirken bir hata oluştu. Lütfen tekrar deneyin.",
    };
  }
}

export async function toggleUserActiveAction(
  userId: string,
  nextIsActive: boolean
): Promise<UserMutationResult> {
  let session;
  let tenantDb;
  try {
    ({ session, tenantDb } = await assertRoleWithTenantDb(UserRole.ADMIN));
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "Yetki doğrulanamadı." };
  }

  const rateCheck = await checkPersistentRateLimit(
    `user-active-toggle:${session.user.organizationId}:${session.user.id}`,
    {
      max: 30,
      windowMs: 15 * 60 * 1000,
    }
  );
  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: "Kısa sürede çok fazla kullanıcı durumu işlemi yapıldı. Lütfen biraz bekleyin.",
    };
  }

  const parsed = toggleUserActiveSchema.safeParse({
    userId,
    nextIsActive: nextIsActive ? "true" : "false",
  });
  if (!parsed.success) {
    return { status: "error", message: "Geçersiz kullanıcı veya durum bilgisi." };
  }

  const targetActive = parsed.data.nextIsActive === "true";

  if (parsed.data.userId === session.user.id && !targetActive) {
    return {
      status: "error",
      message: "Kendi hesabınızı pasifleştiremezsiniz.",
    };
  }

  try {
    const targetUser = await tenantDb.user.findUnique({
      where: { id: parsed.data.userId },
      select: {
        id: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!targetUser) {
      return {
        status: "error",
        message: "Kullanıcı işletmenizde bulunamadı.",
      };
    }

    if (targetUser.isActive === targetActive) {
      return {
        status: "success",
        message: targetActive
          ? `${targetUser.fullName} hesabı zaten aktif.`
          : `${targetUser.fullName} hesabı zaten pasif.`,
      };
    }

    const toggleOutcome = await db.$transaction(
      async (tx) => {
        if (!targetActive && targetUser.role === UserRole.ADMIN) {
          const activeAdminCount = await tx.user.count({
            where: {
              organizationId: session.user.organizationId,
              role: UserRole.ADMIN,
              isActive: true,
            },
          });

          if (activeAdminCount <= 1) {
            return "last_admin" as const;
          }
        }

        const updated = await tx.user.updateMany({
          where: {
            id: targetUser.id,
            organizationId: session.user.organizationId,
          },
          data: { isActive: targetActive },
        });

        if (updated.count !== 1) {
          return "not_found" as const;
        }

        if (!targetActive) {
          await tx.session.deleteMany({
            where: {
              userId: targetUser.id,
              user: { organizationId: session.user.organizationId },
            },
          });
        }

        return "ok" as const;
      },
      { isolationLevel: "Serializable" }
    );

    if (toggleOutcome === "last_admin") {
      return {
        status: "error",
        message: "İşletmede en az bir aktif yönetici bulunmalıdır.",
      };
    }
    if (toggleOutcome === "not_found") {
      return {
        status: "error",
        message: "Kullanıcı işletmenizde bulunamadı.",
      };
    }

    revalidatePath("/panel/kullanicilar");
    revalidatePath("/panel");

    return {
      status: "success",
      message: targetActive
        ? `${targetUser.fullName} hesabı yeniden aktifleştirildi.`
        : `${targetUser.fullName} hesabı pasifleştirildi ve aktif oturumları kapatıldı.`,
    };
  } catch (error) {
    logger.error("users.status_update_failed", { error });
    return {
      status: "error",
      message: "Kullanıcı durumu güncellenirken bir hata oluştu.",
    };
  }
}
