#!/usr/bin/env bash
# =============================================================================
# Atölye Asistanı — Ubuntu 24.04 LTS Sunucu Hazırlama ve Sertleştirme Şablonu
# =============================================================================
# Not: Bu betik, Ubuntu 24.04 LTS VPS kurulumu için referans adımları içerir.
# Çalıştırmadan önce SSH anahtarınızı sudo yetkili kullanıcıya kopyaladığınızdan
# emin olun; aksi halde SSH erişiminiz kesilebilir.
#
# Kullanım (root veya sudo yetkili kullanıcı ile):
#   APP_DOMAIN="atolye.ornek.com" \
#   REPO_URL="https://github.com/esmanuralpdogan/At-lye-asistan-.git" \
#   sudo -E bash deploy/setup-ubuntu.sh
# =============================================================================

set -euo pipefail

APP_USER="${APP_USER:-atolye}"
APP_DIR="${APP_DIR:-/opt/atolye-asistani}"
APP_DOMAIN="${APP_DOMAIN:-}"
REPO_URL="${REPO_URL:-https://github.com/esmanuralpdogan/At-lye-asistan-.git}"

if [[ "$(id -u)" -ne 0 ]]; then
  echo "HATA: Bu betik root (sudo) yetkisiyle çalıştırılmalıdır." >&2
  exit 1
fi

echo "==> 1/7 Sistem güncelleniyor ve otomatik güvenlik güncellemeleri etkinleştiriliyor..."
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl gnupg lsb-release git ufw fail2ban \
  unattended-upgrades nginx certbot python3-certbot-nginx

dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> 2/7 Güvenlik duvarı (UFW: yalnızca 22, 80, 443) ayarlanıyor..."
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "==> 3/7 SSH sertleştirme (root girişi ve parola ile giriş kapalı)..."
cat <<'EOF' > /etc/ssh/sshd_config.d/99-atolye-hardening.conf
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 4
X11Forwarding no
EOF
sshd -t
systemctl reload ssh || systemctl reload sshd

echo "==> 4/7 Node.js 24 LTS ve PM2 kuruluyor..."
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v)" != v24.* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi
npm install -g pm2

echo "==> 5/7 PostgreSQL 17 kuruluyor..."
install -d /usr/share/postgresql-common/pgdg
curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
  https://www.postgresql.org/media/keys/ACCC4CF8.asc
echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" \
  > /etc/apt/sources.list.d/pgdg.list
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get install -y postgresql-17 postgresql-client-17
systemctl enable --now postgresql

echo "==> 6/7 Uygulama kullanıcısı, dizinler ve log klasörü hazırlanıyor..."
if ! id -u "$APP_USER" >/dev/null 2>&1; then
  useradd --system --create-home --shell /bin/bash "$APP_USER"
fi

mkdir -p "$APP_DIR" /var/log/atolye-asistani /var/backups/atolye-asistani /var/www/certbot
chown -R "$APP_USER:$APP_USER" "$APP_DIR" /var/log/atolye-asistani /var/backups/atolye-asistani
chmod 700 /var/backups/atolye-asistani

if [[ ! -d "${APP_DIR}/.git" ]]; then
  sudo -u "$APP_USER" git clone "$REPO_URL" "$APP_DIR"
fi

chmod +x "${APP_DIR}/scripts/backup-db.sh"

echo "==> 7/7 Sonraki manuel adımlar:"
cat <<EOF
1. PostgreSQL 17 içinde en az yetkili veritabanı kullanıcısını oluşturun:
   sudo -u postgres psql -c "CREATE USER atolye_user WITH PASSWORD 'GUCLU_PAROLA';"
   sudo -u postgres psql -c "CREATE DATABASE atolye_asistani OWNER atolye_user;"

2. Üretim ortam değişkenlerini oluşturun (${APP_DIR}/.env, chmod 600):
   cp ${APP_DIR}/.env.example ${APP_DIR}/.env
   chmod 600 ${APP_DIR}/.env
   # DATABASE_URL, APP_URL=https://${APP_DOMAIN:-alanadiniz.com}, AUTH_SECRET, CRON_SECRET doldurun.

3. Bağımlılıkları kurun, migration ve derlemeyi çalıştırın:
   sudo -u ${APP_USER} bash -lc "cd ${APP_DIR} && npm ci && npx prisma migrate deploy && npm run build"

4. PM2 ile başlatın ve yeniden başlatmada otomatik açılmasını kaydedin:
   sudo -u ${APP_USER} bash -lc "cd ${APP_DIR} && pm2 start deploy/ecosystem.config.cjs --env production && pm2 save"
   pm2 startup systemd -u ${APP_USER} --hp /home/${APP_USER}

5. Nginx ve Certbot (Let's Encrypt) kurulumunu tamamlayın:
   sed 's/ALANADINIZ.COM/${APP_DOMAIN:-alanadiniz.com}/g' ${APP_DIR}/deploy/nginx.conf.template > /etc/nginx/sites-available/atolye-asistani
   ln -sf /etc/nginx/sites-available/atolye-asistani /etc/nginx/sites-enabled/atolye-asistani
   rm -f /etc/nginx/sites-enabled/default
   nginx -t && systemctl reload nginx
   certbot --nginx -d ${APP_DOMAIN:-alanadiniz.com}
   certbot renew --dry-run

6. Günlük veritabanı yedeği ve bakım hatırlatma cron görevlerini ekleyin (crontab -e -u ${APP_USER}):
   0 3 * * * ${APP_DIR}/scripts/backup-db.sh >> /var/log/atolye-asistani/backup.log 2>&1
   0 7 * * * curl -fsS -X POST -H "Authorization: Bearer \$(grep '^CRON_SECRET=' ${APP_DIR}/.env | cut -d= -f2- | tr -d '\"')" https://${APP_DOMAIN:-alanadiniz.com}/api/cron/maintenance-reminders >> /var/log/atolye-asistani/cron.log 2>&1
EOF
