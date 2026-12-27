#!/usr/bin/env node
/**
 * Vercel üretim derleme betiği (`npm run vercel-build`).
 *
 * Sıra:
 *   1. `prisma generate` (Prisma Client üretimi)
 *   2. Uzak bir PostgreSQL bağlantı adresi (Neon / Supabase vb.) tanımlıysa `prisma migrate deploy`
 *      - Vercel ortamında `DATABASE_URL` henüz girilmemiş veya `localhost` olarak kalmışsa
 *        derlemeyi kırmadan açık bir uyarı yazar ve `next build` adımına devam eder.
 *   3. `next build`
 */

import { spawnSync } from "node:child_process";
import path from "node:path";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0"]);
const PRISMA_CLI = path.resolve(process.cwd(), "node_modules/prisma/build/index.js");
const NEXT_CLI = path.resolve(process.cwd(), "node_modules/next/dist/bin/next");

function runNodeCli(scriptPath, args) {
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    stdio: "inherit",
    env: process.env,
  });

  if (result.error) {
    console.error(`[vercel-build] Komut çalıştırılamadı: ${scriptPath}`, result.error.message);
    process.exit(1);
  }

  if (typeof result.status === "number" && result.status !== 0) {
    process.exit(result.status);
  }
}

function resolveMigrationDatabaseUrl() {
  return (
    process.env.DIRECT_URL?.trim() ||
    process.env.DATABASE_URL_UNPOOLED?.trim() ||
    process.env.POSTGRES_URL_NON_POOLING?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    ""
  );
}

function isLocalHostname(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return LOCAL_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

// 1. Prisma Client üret
runNodeCli(PRISMA_CLI, ["generate"]);

// 2. Uzak PostgreSQL varsa migration uygula
const migrationUrl = resolveMigrationDatabaseUrl();
const isVercel = process.env.VERCEL === "1";

if (!migrationUrl) {
  if (isVercel) {
    console.warn(
      "[vercel-build] UYARI: Vercel ortamında DATABASE_URL tanımlı değil; prisma migrate deploy atlandı. Yönetilen PostgreSQL (Neon/Supabase) ekledikten sonra Redeploy yapın."
    );
  } else {
    console.error("[vercel-build] HATA: DATABASE_URL tanımlı değil.");
    process.exit(1);
  }
} else if (isVercel && isLocalHostname(migrationUrl)) {
  console.warn(
    "[vercel-build] UYARI: Vercel ortamında DATABASE_URL localhost gösteriyor (bulutta yerel PostgreSQL yoktur). prisma migrate deploy atlandı. Vercel → Settings → Environment Variables içindeki DATABASE_URL değerini Neon/Supabase bağlantı adresiyle değiştirip Redeploy yapın."
  );
} else {
  runNodeCli(PRISMA_CLI, ["migrate", "deploy"]);
}

// 3. Next.js production build
runNodeCli(NEXT_CLI, ["build"]);
