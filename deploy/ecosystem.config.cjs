/**
 * Atölye Asistanı — PM2 Üretim Süreç Yapılandırması (Ubuntu 24.04 LTS VPS)
 *
 * Kullanım:
 *   pm2 start deploy/ecosystem.config.cjs --env production
 *   pm2 save
 *   pm2 startup
 */
module.exports = {
  apps: [
    {
      name: "atolye-asistani",
      cwd: "/opt/atolye-asistani",
      script: "node_modules/.bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      listen_timeout: 10000,
      env_production: {
        NODE_ENV: "production",
        PORT: 3000,
        HOSTNAME: "127.0.0.1",
      },
      out_file: "/var/log/atolye-asistani/out.log",
      error_file: "/var/log/atolye-asistani/error.log",
      merge_logs: true,
      time: false,
    },
  ],
};
