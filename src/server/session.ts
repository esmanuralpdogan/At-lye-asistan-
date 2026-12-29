import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@/generated/prisma/enums";
import { auth } from "@/server/auth";
import { db } from "@/server/db";

export type ActiveSessionOrganization = {
  id: string;
  name: string;
  sector: string | null;
};

export type ActiveSessionUser = {
  id: string;
  fullName: string;
  email: string;
  organizationId: string;
  role: UserRole;
  isActive: boolean;
};

export type ActiveSession = {
  sessionId: string;
  expiresAt: Date;
  user: ActiveSessionUser;
  organization: ActiveSessionOrganization;
};

/**
 * İstek başına tek seferde (React cache) oturumu ve güncel kullanıcı/rol/aktiflik
 * bilgisini sunucuda doğrular. Böylece rol değişikliği veya pasifleştirme anında
 * geçerli olur ve aynı istek içinde tekrar eden sorgu atılmaz.
 */
export const getServerSession = cache(async (): Promise<ActiveSession | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || !session.user) {
    return null;
  }

  const persistedSession = await db.session.findUnique({
    where: { id: session.session.id },
    select: {
      id: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          organizationId: true,
          role: true,
          isActive: true,
          organization: {
            select: {
              id: true,
              name: true,
              sector: true,
              isActive: true,
            },
          },
        },
      },
    },
  });

  if (
    !persistedSession ||
    persistedSession.expiresAt <= new Date() ||
    persistedSession.user.id !== session.user.id
  ) {
    return null;
  }

  const currentUser = persistedSession.user;

  if (!currentUser || !currentUser.isActive || !currentUser.organization.isActive) {
    return null;
  }

  return {
    sessionId: persistedSession.id,
    expiresAt: persistedSession.expiresAt,
    user: {
      id: currentUser.id,
      fullName: currentUser.fullName,
      email: currentUser.email,
      organizationId: currentUser.organizationId,
      role: currentUser.role,
      isActive: currentUser.isActive,
    },
    organization: {
      id: currentUser.organization.id,
      name: currentUser.organization.name,
      sector: currentUser.organization.sector,
    },
  };
});

export async function requireServerSession(nextPath?: string): Promise<ActiveSession> {
  const session = await getServerSession();
  if (!session) {
    const target = nextPath ? `/giris?next=${encodeURIComponent(nextPath)}` : "/giris";
    redirect(target);
  }
  return session;
}
