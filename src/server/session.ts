import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRole } from "@/generated/prisma/enums";
import { auth } from "@/server/auth";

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
};

/**
 * İstek başına tek seferde oturum bilgisini çözer (Better Auth cookieCache destekli).
 */
export const getServerSession = cache(async (): Promise<ActiveSession | null> => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session || !session.user) {
    return null;
  }

  if (session.user.isActive === false) {
    return null;
  }

  return {
    sessionId: session.session.id,
    expiresAt: session.session.expiresAt,
    user: {
      id: session.user.id,
      fullName: session.user.name,
      email: session.user.email,
      organizationId: session.user.organizationId,
      role: session.user.role as UserRole,
      isActive: session.user.isActive,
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
