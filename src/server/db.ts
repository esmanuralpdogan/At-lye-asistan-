import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_PRISMA_URL?.trim() ||
    process.env.POSTGRES_URL?.trim();

  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";

  if (!connectionString && !isBuildPhase) {
    throw new Error("DATABASE_URL ortam değişkeni tanımlı değil.");
  }

  const isServerless = process.env.VERCEL === "1";
  const adapter = new PrismaPg({
    connectionString:
      connectionString ?? "postgresql://build-placeholder:build@127.0.0.1:5432/build",
    max: isServerless ? 5 : 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
  });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = db;
