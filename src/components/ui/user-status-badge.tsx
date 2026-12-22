import { CheckCircle2, PauseCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type UserStatusBadgeProps = {
  isActive: boolean;
  className?: string;
};

/**
 * Kullanıcı aktif/pasif durum rozeti (lucide-react ikonu + metin + tasarım token'ı).
 */
export function UserStatusBadge({ isActive, className }: UserStatusBadgeProps) {
  if (isActive) {
    return (
      <Badge variant="success" className={className}>
        <CheckCircle2 aria-hidden="true" />
        <span>Aktif</span>
      </Badge>
    );
  }

  return (
    <Badge variant="neutral" className={className}>
      <PauseCircle aria-hidden="true" />
      <span>Pasif</span>
    </Badge>
  );
}
