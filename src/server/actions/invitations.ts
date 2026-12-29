"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword } from "better-auth/crypto";
import { UserRole } from "@/generated/prisma/enums";
import { acceptInvitationSchema } from "@/lib/validation/users";
import type { AuthActionState } from "@/server/actions/auth";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { hashInvitationToken } from "@/server/invitation-tokens";
import { logger } from "@/server/logger";
import { checkPersistentRateLimit, getClientIpFromHeaders } from "@/server/rate-limit";

const RATE_LIMIT_ERROR =
  "Çok fazla deneme yaptınız. Lütfen birkaç dakika bekleyip tekrar deneyin.";

function getStringField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function acceptInvitationAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const rawValues = {
    token: getStringField(formData, "token"),
    fullName: getStringField(formData, "fullName"),
    phone: getStringField(formData, "phone"),
  };

  const requestHeaders = await headers();
  const clientIp = getClientIpFromHeaders(requestHeaders);
  const rateCheck = await checkPersistentRateLimit(`accept-invite:${clientIp}`, {
    max: 10,
    windowMs: 15 * 60 * 1000,
  });

  if (!rateCheck.allowed) {
    return {
      status: "error",
      message: RATE_LIMIT_ERROR,
      values: rawValues,
    };
  }

  const parsed = acceptInvitationSchema.safeParse({
    token: rawValues.token,
    fullName: rawValues.fullName,
    phone: rawValues.phone,
    password: getStringField(formData, "password"),
    confirmPassword: getStringField(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formdaki eksik veya hatalı alanları kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors,
      values: rawValues,
    };
  }

  const { token, fullName, phone, password } = parsed.data;
  const tokenHash = hashInvitationToken(token);

  let acceptedRole: UserRole = UserRole.OPERATOR;

  try {
    const invitation = await db.invitation.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        organizationId: true,
        email: true,
        role: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        organization: {
          select: {
            isActive: true,
          },
        },
      },
    });

    if (!invitation || invitation.revokedAt) {
      return {
        status: "error",
        message: "Davet bağlantısı geçersiz veya iptal edilmiş. Yöneticinizden yeni bir davet isteyin.",
        values: rawValues,
      };
    }

    if (invitation.acceptedAt) {
      return {
        status: "error",
        message: "Bu davet bağlantısı daha önce kullanılmış. Hesabınızla giriş yapabilirsiniz.",
        values: rawValues,
      };
    }

    if (invitation.expiresAt <= new Date()) {
      return {
        status: "error",
        message: "Bu davet bağlantısının süresi dolmuş. Yöneticinizden yeni bir davet isteyin.",
        values: rawValues,
      };
    }

    if (!invitation.organization.isActive) {
      return {
        status: "error",
        message: "Bu işletme hesabı şu anda aktif değil.",
        values: rawValues,
      };
    }

    acceptedRole = invitation.role;

    const existingUser = await db.user.findUnique({
      where: { email: invitation.email },
      select: { id: true },
    });

    if (existingUser) {
      return {
        status: "error",
        message: "Bu e-posta adresiyle zaten bir hesap bulunuyor. Giriş sayfasından oturum açın.",
        values: rawValues,
      };
    }

    const hashedPassword = await hashPassword(password);
    const now = new Date();

    const claimed = await db.$transaction(async (tx) => {
      const claimResult = await tx.invitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          acceptedAt: now,
        },
      });

      if (claimResult.count !== 1) {
        return false;
      }

      const user = await tx.user.create({
        data: {
          organizationId: invitation.organizationId,
          fullName,
          email: invitation.email,
          role: invitation.role,
          phone: phone || null,
          isActive: true,
          emailVerified: true,
        },
      });

      await tx.account.create({
        data: {
          userId: user.id,
          providerId: "credential",
          accountId: user.id,
          password: hashedPassword,
        },
      });

      return true;
    });

    if (!claimed) {
      return {
        status: "error",
        message: "Davet bağlantısı geçerliliğini yitirmiş. Yöneticinizden yeni bir davet isteyin.",
        values: rawValues,
      };
    }

    await auth.api.signInEmail({
      body: {
        email: invitation.email,
        password,
      },
      headers: requestHeaders,
    });
  } catch (error) {
    logger.error("invitations.accept_failed", { error });
    return {
      status: "error",
      message: "Hesabınız oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.",
      values: rawValues,
    };
  }

  redirect(acceptedRole === UserRole.TECHNICIAN ? "/panel/islerim" : "/panel");
}
