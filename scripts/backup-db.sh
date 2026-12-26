#!/usr/bin/env bash
# =============================================================================
# Atölye Asistanı — Günlük PostgreSQL Yedekleme Betiği (pg_dump)
# =============================================================================
# Kullanım:
#   chmod +x scripts/backup-db.sh
#   ./scripts/backup-db.sh
#
# Örnek crontab (her gece 03:00):
#   0 3 * * * /opt/atolye-asistani/scripts/backup-db.sh >> /var/log/atolye-backup.log 2>&1
#
# Güvenlik:
#   - umask 077 ile yedek dosyaları yalnızca sahibi tarafından okunabilir (600).
#   - DATABASE_URL veya parola hiçbir zaman çıktıya ya da loglara yazılmaz.
#   - Yedek tamamlandıktan sonra pg_restore --list ve SHA-256 ile doğrulanır.
# =============================================================================

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${ENV_FILE:-${APP_ROOT}/.env}"

log_info() {
  printf '%s [INFO] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$1"
}

log_error() {
  printf '%s [ERROR] %s\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$1" >&2
}

# .env dosyasından yalnızca gerekli değişkenleri güvenli biçimde oku (shell eval yok)
read_env_value() {
  local key="$1"
  local file="$2"
  if [[ ! -f "$file" ]]; then
    return 0
  fi
  local line
  line="$(grep -E "^[[:space:]]*${key}=" "$file" | tail -n 1 || true)"
  if [[ -z "$line" ]]; then
    return 0
  fi
  local value="${line#*=}"
  value="${value%$'\r'}"
  value="${value#\"}"
  value="${value%\"}"
  value="${value#\'}"
  value="${value%\'}"
  printf '%s' "$value"
}

if [[ -z "${DATABASE_URL:-}" ]]; then
  DATABASE_URL="$(read_env_value "DATABASE_URL" "$ENV_FILE")"
fi

if [[ -z "${BACKUP_DIR:-}" ]]; then
  BACKUP_DIR="$(read_env_value "BACKUP_DIR" "$ENV_FILE")"
fi
BACKUP_DIR="${BACKUP_DIR:-/var/backups/atolye-asistani}"

if [[ -z "${BACKUP_RETENTION_DAYS:-}" ]]; then
  BACKUP_RETENTION_DAYS="$(read_env_value "BACKUP_RETENTION_DAYS" "$ENV_FILE")"
fi
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

if [[ -z "${DATABASE_URL:-}" ]]; then
  log_error "DATABASE_URL tanımlı değil. Ortam değişkeni veya ${ENV_FILE} içinde belirtin."
  exit 1
fi

if ! [[ "$BACKUP_RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]]; then
  log_error "BACKUP_RETENTION_DAYS pozitif bir tam sayı olmalıdır."
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  log_error "pg_dump komutu bulunamadı. postgresql-client paketini kurun."
  exit 1
fi

if ! command -v pg_restore >/dev/null 2>&1; then
  log_error "pg_restore komutu bulunamadı. postgresql-client paketini kurun."
  exit 1
fi

# Prisma'nın kullandığı `?schema=public` parametresini libpq/pg_dump uyumluluğu için temizle
sanitize_pg_uri() {
  local uri="$1"
  # ?schema=...& -> ?  |  &schema=... -> ""  |  ?schema=... -> ""
  uri="$(printf '%s' "$uri" | sed -E 's/([?&])schema=[^&]*&/\1/g; s/([?&])schema=[^&]*$//g; s/\?$//g')"
  printf '%s' "$uri"
}

PG_URI="$(sanitize_pg_uri "$DATABASE_URL")"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

TIMESTAMP="$(date -u '+%Y%m%d_%H%M%S')"
BACKUP_FILE="${BACKUP_DIR}/atolye_asistani_${TIMESTAMP}.dump"
TMP_FILE="${BACKUP_FILE}.tmp"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

cleanup() {
  if [[ -f "$TMP_FILE" ]]; then
    rm -f "$TMP_FILE"
  fi
}
trap cleanup EXIT

log_info "PostgreSQL yedeği başlatılıyor (dizin: ${BACKUP_DIR})."

pg_dump \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-acl \
  --file="$TMP_FILE" \
  "$PG_URI"

# Arşiv bütünlüğünü doğrula
pg_restore --list "$TMP_FILE" >/dev/null

mv "$TMP_FILE" "$BACKUP_FILE"
chmod 600 "$BACKUP_FILE"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$BACKUP_FILE" > "$CHECKSUM_FILE"
  chmod 600 "$CHECKSUM_FILE"
fi

BACKUP_SIZE="$(du -h "$BACKUP_FILE" | cut -f1)"
log_info "Yedek başarıyla oluşturuldu ve doğrulandı: $(basename "$BACKUP_FILE") (${BACKUP_SIZE})."

# Süresi dolan eski yedekleri temizle
DELETED_COUNT=0
while IFS= read -r -d '' old_file; do
  rm -f "$old_file" "${old_file}.sha256"
  DELETED_COUNT=$((DELETED_COUNT + 1))
done < <(find "$BACKUP_DIR" -maxdepth 1 -type f -name 'atolye_asistani_*.dump' -mtime +"$BACKUP_RETENTION_DAYS" -print0)

log_info "Eski yedek temizliği tamamlandı (saklama: ${BACKUP_RETENTION_DAYS} gün, silinen: ${DELETED_COUNT})."
