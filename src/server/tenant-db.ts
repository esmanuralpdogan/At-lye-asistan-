import type { UserRole } from "@/generated/prisma/enums";
import {
  assertRole,
  requireRole,
  type RequireRoleOptions,
} from "@/server/authorization";
import { db } from "@/server/db";
import { requireServerSession, type ActiveSession } from "@/server/session";

export class TenantIsolationError extends Error {
  constructor(message = "Kiracı izolasyonu ihlali tespit edildi.") {
    super(message);
    this.name = "TenantIsolationError";
  }
}

type JsonObject = Record<string, unknown>;

const TENANT_SCOPED_MODELS = new Set<string>([
  "User",
  "Invitation",
  "Machine",
  "Fault",
  "FaultStatusHistory",
  "FaultMedia",
  "AiAnalysis",
  "AiQuotaUsage",
  "MaintenanceLog",
  "MaintenancePlan",
  "Notification",
  "NotificationPreference",
  "MaintenanceReminderDelivery",
]);

const GENERAL_WHERE_OPERATIONS = new Set<string>([
  "findMany",
  "findFirst",
  "findFirstOrThrow",
  "count",
  "aggregate",
  "groupBy",
  "updateMany",
  "updateManyAndReturn",
  "deleteMany",
]);

const UNIQUE_WHERE_OPERATIONS = new Set<string>([
  "findUnique",
  "findUniqueOrThrow",
  "update",
  "delete",
  "upsert",
]);

const BLOCKED_AUTH_MODELS = new Set<string>(["Account", "Verification", "RateLimit"]);

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertNonEmptyOrganizationId(organizationId: string): void {
  if (typeof organizationId !== "string" || organizationId.trim().length === 0) {
    throw new TenantIsolationError("Geçerli bir işletme kimliği (organizationId) gereklidir.");
  }
}

/**
 * Genel filtrelerde (findMany, findFirst, count, updateMany, deleteMany vb.)
 * `OR` veya özel koşullarla atlatılamayacak şekilde zorunlu `AND` filtresi ekler.
 */
function scopeGeneralWhere(existingWhere: unknown, organizationId: string): JsonObject {
  if (!isPlainObject(existingWhere) || Object.keys(existingWhere).length === 0) {
    return { organizationId };
  }
  return {
    AND: [existingWhere, { organizationId }],
  };
}

/**
 * Tekil sorgularda (findUnique, update, delete, upsert) en üstteki tekil anahtarı
 * korurken zorunlu `organizationId` koşulunu ekler ve farklı kiracı ID denemelerini reddeder.
 */
function scopeUniqueWhere(existingWhere: unknown, organizationId: string): JsonObject {
  if (!isPlainObject(existingWhere)) {
    throw new TenantIsolationError("Tekil sorgu için geçerli bir filtre nesnesi gereklidir.");
  }

  for (const [key, value] of Object.entries(existingWhere)) {
    if (key === "organizationId" && value !== undefined && value !== organizationId) {
      throw new TenantIsolationError("Başka bir işletmenin verisine erişim reddedildi.");
    }
    // Bileşik unique anahtarlar (ör. organizationId_code)
    if (key.includes("organizationId") && isPlainObject(value)) {
      if (
        "organizationId" in value &&
        value.organizationId !== undefined &&
        value.organizationId !== organizationId
      ) {
        throw new TenantIsolationError("Başka bir işletmenin bileşik anahtarına erişim reddedildi.");
      }
    }
  }

  const nextWhere: JsonObject = {
    ...existingWhere,
    organizationId,
  };

  const existingAnd = existingWhere.AND;
  if (Array.isArray(existingAnd)) {
    nextWhere.AND = [...existingAnd, { organizationId }];
  } else if (isPlainObject(existingAnd)) {
    nextWhere.AND = [existingAnd, { organizationId }];
  }

  return nextWhere;
}

function assertNestedOrganizationOwnership(value: unknown, organizationId: string, depth = 0): void {
  if (depth > 8 || value === null || value === undefined) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNestedOrganizationOwnership(item, organizationId, depth + 1);
    }
    return;
  }
  if (!isPlainObject(value)) {
    return;
  }

  if (
    "organizationId" in value &&
    value.organizationId !== undefined &&
    value.organizationId !== organizationId
  ) {
    throw new TenantIsolationError("İç içe kayıt verisinde başka bir işletme kimliği kullanılamaz.");
  }

  if ("organization" in value && isPlainObject(value.organization)) {
    const connect = value.organization.connect;
    if (isPlainObject(connect) && "id" in connect && connect.id !== organizationId) {
      throw new TenantIsolationError("İç içe kayıtta başka bir işletmeye bağlantı kurulamaz.");
    }
  }

  for (const nested of Object.values(value)) {
    if (nested && typeof nested === "object") {
      assertNestedOrganizationOwnership(nested, organizationId, depth + 1);
    }
  }
}

/**
 * Kayıt oluşturmada `organizationId` alanını zorunlu olarak mevcut kiracıya sabitler;
 * farklı bir `organizationId` veya `organization.connect.id` geçirilirse reddeder.
 */
function enforceCreateData(data: unknown, organizationId: string): unknown {
  if (Array.isArray(data)) {
    return data.map((item) => enforceCreateData(item, organizationId));
  }

  if (!isPlainObject(data)) {
    throw new TenantIsolationError("Kayıt oluşturma verisi geçersiz.");
  }

  assertNestedOrganizationOwnership(data, organizationId);

  if ("organization" in data && isPlainObject(data.organization)) {
    return {
      ...data,
      organization: {
        connect: { id: organizationId },
      },
    };
  }

  return {
    ...data,
    organizationId,
  };
}

/**
 * Güncelleme verisinde `organizationId` veya `organization` ilişkisinin
 * başka bir işletmeye taşınmasını engeller.
 */
function enforceUpdateData(data: unknown, organizationId: string): JsonObject {
  if (!isPlainObject(data)) {
    return {};
  }

  if ("organizationId" in data && data.organizationId !== undefined) {
    const incoming = data.organizationId;
    if (incoming !== organizationId) {
      throw new TenantIsolationError("Kaydın işletme sahipliği değiştirilemez.");
    }
  }

  if ("organization" in data && data.organization !== undefined) {
    throw new TenantIsolationError("Kaydın işletme ilişkisi değiştirilemez.");
  }

  assertNestedOrganizationOwnership(data, organizationId);

  return data;
}

/**
 * Organization tablosu için yalnızca kendi işletme kaydına izin verir.
 */
function scopeOrganizationArgs(
  operation: string,
  args: JsonObject,
  organizationId: string
): JsonObject {
  if (
    operation === "create" ||
    operation === "createMany" ||
    operation === "createManyAndReturn" ||
    operation === "upsert"
  ) {
    throw new TenantIsolationError("Kiracı istemcisi ile yeni işletme oluşturulamaz.");
  }

  if (operation === "delete" || operation === "deleteMany") {
    throw new TenantIsolationError("Kiracı istemcisi ile işletme silinemez.");
  }

  if (UNIQUE_WHERE_OPERATIONS.has(operation)) {
    const existingWhere = isPlainObject(args.where) ? args.where : {};
    if ("id" in existingWhere && existingWhere.id !== undefined && existingWhere.id !== organizationId) {
      return {
        ...args,
        where: {
          ...existingWhere,
          AND: [{ id: organizationId }],
        },
      };
    }
    return {
      ...args,
      where: {
        ...existingWhere,
        id: organizationId,
      },
    };
  }

  if (GENERAL_WHERE_OPERATIONS.has(operation)) {
    const existingWhere = isPlainObject(args.where) ? args.where : undefined;
    return {
      ...args,
      where: existingWhere ? { AND: [existingWhere, { id: organizationId }] } : { id: organizationId },
    };
  }

  return args;
}

/**
 * Session tablosunda yalnızca ilgili işletmeye ait kullanıcıların oturumlarına
 * (örneğin pasifleştirmede oturum sonlandırma) erişime izin verir.
 */
function scopeSessionArgs(
  operation: string,
  args: JsonObject,
  organizationId: string
): JsonObject {
  const allowedSessionOps = new Set(["findMany", "findFirst", "count", "deleteMany"]);
  if (!allowedSessionOps.has(operation)) {
    throw new TenantIsolationError("Oturum tablosunda bu işleme kiracı katmanından izin verilmez.");
  }

  const tenantUserFilter = { user: { organizationId } };
  const existingWhere = isPlainObject(args.where) ? args.where : undefined;

  return {
    ...args,
    where: existingWhere ? { AND: [existingWhere, tenantUserFilter] } : tenantUserFilter,
  };
}

/**
 * Defense-in-depth: tekil bir nesne döndüğünde `organizationId` alanı varsa doğrular.
 */
function verifySingleResultOwnership(
  model: string,
  result: unknown,
  organizationId: string
): unknown {
  if (!isPlainObject(result)) {
    return result;
  }

  if (model === "Organization" && "id" in result && result.id !== organizationId) {
    throw new TenantIsolationError("İşletme verisi izolasyon doğrulamasından geçemedi.");
  }

  if (
    TENANT_SCOPED_MODELS.has(model) &&
    "organizationId" in result &&
    typeof result.organizationId === "string" &&
    result.organizationId !== organizationId
  ) {
    throw new TenantIsolationError("Kiracı veri izolasyonu doğrulaması başarısız oldu.");
  }

  return result;
}

/**
 * Belirli bir `organizationId` için zorunlu kiracı izolasyonlu Prisma istemcisi üretir.
 * Uygulama içindeki tüm iş sorguları doğrudan `db` yerine bu katman üzerinden yapılır.
 */
export function createTenantDb(organizationId: string) {
  assertNonEmptyOrganizationId(organizationId);

  return db.$extends({
    name: "tenant-isolation",
    query: {
      $allOperations({ model, operation, args, query }) {
        if (!model) {
          throw new TenantIsolationError(
            `Ham veritabanı işlemi kiracı katmanında engellendi: ${operation}`
          );
        }
        return query(args);
      },
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model) {
            throw new TenantIsolationError("Model bilgisi olmayan sorgu kiracı katmanında çalıştırılamaz.");
          }

          if (BLOCKED_AUTH_MODELS.has(model)) {
            throw new TenantIsolationError(
              `${model} tablosuna kiracı katmanından doğrudan erişilemez.`
            );
          }

          const executeScoped = query as unknown as (nextArgs: JsonObject) => Promise<unknown>;
          const rawArgs: JsonObject = isPlainObject(args) ? { ...args } : {};

          if (model === "Organization") {
            const scoped = scopeOrganizationArgs(operation, rawArgs, organizationId);
            const result = await executeScoped(scoped);
            return verifySingleResultOwnership(model, result, organizationId);
          }

          if (model === "Session") {
            const scoped = scopeSessionArgs(operation, rawArgs, organizationId);
            return executeScoped(scoped);
          }

          if (!TENANT_SCOPED_MODELS.has(model)) {
            throw new TenantIsolationError(`Bilinmeyen model için kiracı kuralı tanımlı değil: ${model}`);
          }

          if (operation === "create" || operation === "createMany" || operation === "createManyAndReturn") {
            rawArgs.data = enforceCreateData(rawArgs.data, organizationId);
            const result = await executeScoped(rawArgs);
            return verifySingleResultOwnership(model, result, organizationId);
          }

          if (operation === "upsert") {
            rawArgs.where = scopeUniqueWhere(rawArgs.where, organizationId);
            rawArgs.create = enforceCreateData(rawArgs.create, organizationId);
            rawArgs.update = enforceUpdateData(rawArgs.update, organizationId);
            const result = await executeScoped(rawArgs);
            return verifySingleResultOwnership(model, result, organizationId);
          }

          if (UNIQUE_WHERE_OPERATIONS.has(operation)) {
            rawArgs.where = scopeUniqueWhere(rawArgs.where, organizationId);
            if (operation === "update") {
              rawArgs.data = enforceUpdateData(rawArgs.data, organizationId);
            }
            const result = await executeScoped(rawArgs);
            return verifySingleResultOwnership(model, result, organizationId);
          }

          if (GENERAL_WHERE_OPERATIONS.has(operation)) {
            rawArgs.where = scopeGeneralWhere(rawArgs.where, organizationId);
            if (operation === "updateMany" || operation === "updateManyAndReturn") {
              rawArgs.data = enforceUpdateData(rawArgs.data, organizationId);
            }
            return executeScoped(rawArgs);
          }

          throw new TenantIsolationError(`Desteklenmeyen kiracı işlemi: ${model}.${operation}`);
        },
      },
    },
  });
}

export type TenantDb = ReturnType<typeof createTenantDb>;

export type TenantSessionContext = {
  session: ActiveSession;
  tenantDb: TenantDb;
};

/**
 * Aktif oturumu doğrular ve yalnızca o işletmenin verilerine erişen `tenantDb` döndürür.
 */
export async function requireTenantSession(nextPath?: string): Promise<TenantSessionContext> {
  const session = await requireServerSession(nextPath);
  return {
    session,
    tenantDb: createTenantDb(session.user.organizationId),
  };
}

/**
 * Rol yetkisini doğrular (sayfalarda 403/giriş yönlendirmesi) ve kiracı istemcisini döndürür.
 */
export async function requireRoleWithTenantDb(
  allowedRoles: UserRole | readonly UserRole[],
  options?: RequireRoleOptions
): Promise<TenantSessionContext> {
  const session = await requireRole(allowedRoles, options);
  return {
    session,
    tenantDb: createTenantDb(session.user.organizationId),
  };
}

/**
 * Server Action ve Route Handler'lar için rol doğrulaması + kiracı istemcisi.
 */
export async function assertRoleWithTenantDb(
  allowedRoles: UserRole | readonly UserRole[]
): Promise<TenantSessionContext> {
  const session = await assertRole(allowedRoles);
  return {
    session,
    tenantDb: createTenantDb(session.user.organizationId),
  };
}
