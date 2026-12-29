"use client";

import { useState, useTransition } from "react";
import { UserRole } from "@/generated/prisma/enums";
import { FormAlert } from "@/components/auth/form-alert";
import { RoleBadge } from "@/components/ui/role-badge";
import { UserStatusBadge } from "@/components/ui/user-status-badge";
import { USER_ROLE_LABELS } from "@/lib/domain-labels";
import { USER_ROLE_LIST } from "@/lib/roles";
import {
  toggleUserActiveAction,
  updateUserRoleAction,
  type UserMutationResult,
} from "@/server/actions/users";

export type ManagedUserItem = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

type UserManagementListProps = {
  users: ManagedUserItem[];
  currentUserId: string;
};

function formatDateTr(iso: string | null): string {
  if (!iso) {
    return "Henüz giriş yapmadı";
  }
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function UserActionControls({
  user,
  isSelf,
  onResult,
}: {
  user: ManagedUserItem;
  isSelf: boolean;
  onResult: (result: UserMutationResult) => void;
}) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.role);
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [isPending, startTransition] = useTransition();

  const roleChanged = selectedRole !== user.role;

  function handleSaveRole() {
    startTransition(async () => {
      try {
        const result = await updateUserRoleAction(user.id, selectedRole);
        if (result.status === "error") {
          setSelectedRole(user.role);
        }
        onResult(result);
      } catch {
        setSelectedRole(user.role);
        onResult({
          status: "error",
          message: "Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.",
        });
      }
    });
  }

  function handleToggleActive(nextActive: boolean) {
    startTransition(async () => {
      try {
        const result = await toggleUserActiveAction(user.id, nextActive);
        setConfirmDeactivate(false);
        onResult(result);
      } catch {
        setConfirmDeactivate(false);
        onResult({
          status: "error",
          message: "Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.",
        });
      }
    });
  }

  if (isSelf) {
    return (
      <span className="inline-flex min-h-11 items-center text-xs font-medium text-foreground-muted">
        Kendi hesabınız
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="flex items-center gap-2">
        <select
          aria-label={`${user.fullName} rolünü seçin`}
          value={selectedRole}
          disabled={isPending}
          onChange={(event) => setSelectedRole(event.target.value as UserRole)}
          className="min-h-11 rounded-lg border border-border bg-surface px-3 py-2 text-base text-foreground focus:border-primary disabled:opacity-60 sm:text-sm"
        >
          {USER_ROLE_LIST.map((role) => (
            <option key={role} value={role}>
              {USER_ROLE_LABELS[role]}
            </option>
          ))}
        </select>

        {roleChanged ? (
          <button
            type="button"
            disabled={isPending}
            onClick={handleSaveRole}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Kaydediliyor..." : "Kaydet"}
          </button>
        ) : null}
      </div>

      {user.isActive ? (
        confirmDeactivate ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => handleToggleActive(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-status-danger bg-status-danger/10 px-3.5 py-2 text-sm font-semibold text-status-danger transition-colors hover:bg-status-danger/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? "İşleniyor..." : "Onayla"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmDeactivate(false)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60"
            >
              Vazgeç
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setConfirmDeactivate(true)}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-status-danger/40 bg-surface px-3.5 py-2 text-sm font-semibold text-status-danger transition-colors hover:bg-status-danger/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Pasifleştir
          </button>
        )
      ) : (
        <button
          type="button"
          disabled={isPending}
          onClick={() => handleToggleActive(true)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-status-success/40 bg-surface px-3.5 py-2 text-sm font-semibold text-status-success transition-colors hover:bg-status-success/10 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "İşleniyor..." : "Aktifleştir"}
        </button>
      )}
    </div>
  );
}

export function UserManagementList({ users, currentUserId }: UserManagementListProps) {
  const [feedback, setFeedback] = useState<UserMutationResult | null>(null);

  return (
    <section
      aria-labelledby="users-list-heading"
      className="rounded-xl border border-border bg-surface shadow-sm"
    >
      <div className="border-b border-border px-5 py-4 sm:px-6">
        <h2 id="users-list-heading" className="text-lg font-semibold text-foreground">
          İşletme Kullanıcıları
        </h2>
        <p className="mt-0.5 text-sm text-foreground-muted">
          Çalışan rollerini güncelleyebilir veya ayrılan çalışanların hesaplarını pasifleştirebilirsiniz.
        </p>
      </div>

      {feedback ? (
        <div className="border-b border-border px-5 py-3 sm:px-6">
          <FormAlert variant={feedback.status} message={feedback.message} />
        </div>
      ) : null}

      {users.length === 0 ? (
        <div className="px-5 py-10 text-center sm:px-6">
          <p className="text-base font-medium text-foreground">Henüz kullanıcı bulunmuyor.</p>
          <p className="mt-1 text-sm text-foreground-muted">
            Yukarıdaki davet formu ile ekibinize çalışan ekleyebilirsiniz.
          </p>
        </div>
      ) : (
        <>
          {/* Mobil kart görünümü (360px+) */}
          <div className="divide-y divide-border md:hidden">
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <article key={user.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-foreground">
                        {user.fullName}{" "}
                        {isSelf ? (
                          <span className="text-xs font-medium text-primary">(Siz)</span>
                        ) : null}
                      </p>
                      <p className="break-all text-sm text-foreground-muted">{user.email}</p>
                      {user.phone ? (
                        <p className="text-xs text-foreground-muted">{user.phone}</p>
                      ) : null}
                    </div>
                    <UserStatusBadge isActive={user.isActive} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <RoleBadge role={user.role} />
                    <span className="text-xs text-foreground-muted">
                      Son giriş: {formatDateTr(user.lastLoginAt)}
                    </span>
                  </div>

                  <div className="pt-1">
                    <UserActionControls user={user} isSelf={isSelf} onResult={setFeedback} />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Masaüstü tablo görünümü (md+) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-surface-muted text-xs font-semibold uppercase tracking-wide text-foreground-muted">
                  <th scope="col" className="px-6 py-3.5">
                    Kullanıcı
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Rol
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Durum
                  </th>
                  <th scope="col" className="px-4 py-3.5">
                    Son Giriş
                  </th>
                  <th scope="col" className="px-6 py-3.5">
                    İşlemler
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {users.map((user) => {
                  const isSelf = user.id === currentUserId;
                  return (
                    <tr key={user.id} className="hover:bg-surface-muted/50">
                      <td className="px-6 py-4 align-middle">
                        <p className="font-semibold text-foreground">
                          {user.fullName}{" "}
                          {isSelf ? (
                            <span className="text-xs font-medium text-primary">(Siz)</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-foreground-muted">{user.email}</p>
                        {user.phone ? (
                          <p className="text-xs text-foreground-muted">{user.phone}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="px-4 py-4 align-middle">
                        <UserStatusBadge isActive={user.isActive} />
                      </td>
                      <td className="px-4 py-4 align-middle text-xs text-foreground-muted">
                        {formatDateTr(user.lastLoginAt)}
                      </td>
                      <td className="px-6 py-4 align-middle">
                        <UserActionControls user={user} isSelf={isSelf} onResult={setFeedback} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
