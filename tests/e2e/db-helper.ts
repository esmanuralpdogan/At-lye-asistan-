import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { Client } from "pg";

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL tanımlı değil.");
  }
  return url;
}

export async function withPgClient<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: getDatabaseUrl() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function deleteFaultsByIds(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  await withPgClient(async (client) => {
    await client.query(`DELETE FROM "faults" WHERE id = ANY($1::text[])`, [ids]);
  });
}

export async function createTenantBIdorFixture(): Promise<{
  tenantBOrgId: string;
  tenantBMachineId: string;
  tenantBMachineQr: string;
  tenantBFaultId: string;
  tenantAMachineId: string;
}> {
  return withPgClient(async (client) => {
    const suffix = randomBytes(6).toString("hex");
    const tenantBOrgId = `org_idor_${suffix}`;
    const userBId = `usr_idor_${suffix}`;
    const tenantBMachineId = `mch_idor_${suffix}`;
    const tenantBFaultId = `flt_idor_${suffix}`;
    const tenantBMachineQr = randomBytes(24).toString("base64url");
    const now = new Date();

    await client.query(
      `INSERT INTO "organizations" (id, name, slug, sector, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, true, $5, $5)`,
      [
        tenantBOrgId,
        "İkinci Kiracı Test Atölyesi",
        `idor-test-org-${suffix}`,
        "Plastik Enjeksiyon",
        now,
      ]
    );

    await client.query(
      `INSERT INTO "users" (id, organization_id, full_name, email, role, is_active, email_verified, created_at, updated_at)
       VALUES ($1, $2, $3, $4, 'ADMIN', true, true, $5, $5)`,
      [
        userBId,
        tenantBOrgId,
        "Kiracı B Yöneticisi",
        `admin-${suffix}@idor-tenant-b.test`,
        now,
      ]
    );

    await client.query(
      `INSERT INTO "machines" (id, organization_id, code, name, qr_token, status, criticality, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'ACTIVE', 'HIGH', $6, $6)`,
      [
        tenantBMachineId,
        tenantBOrgId,
        "ENJ-99",
        "Kiracı B Gizli Enjeksiyon Makinesi",
        tenantBMachineQr,
        now,
      ]
    );

    await client.query(
      `INSERT INTO "faults" (id, organization_id, machine_id, reported_by_id, title, description, category, priority, status, machine_stopped, is_recurring, started_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'OTHER', 'HIGH', 'OPEN', false, false, $7, $7, $7)`,
      [
        tenantBFaultId,
        tenantBOrgId,
        tenantBMachineId,
        userBId,
        "Kiracı B Gizli Arıza Kaydı",
        "Bu kayıt kesinlikle Kiracı A tarafından görülmemelidir.",
        now,
      ]
    );

    const machineARes = await client.query<{ id: string }>(
      `SELECT m.id
       FROM "machines" m
       INNER JOIN "organizations" o ON o.id = m.organization_id
       WHERE o.slug = 'bartin-metal-atolyesi' AND m.archived_at IS NULL
       ORDER BY m.code ASC
       LIMIT 1`
    );

    const tenantAMachineId = machineARes.rows[0]?.id ?? randomUUID();

    return {
      tenantBOrgId,
      tenantBMachineId,
      tenantBMachineQr,
      tenantBFaultId,
      tenantAMachineId,
    };
  });
}

export async function deleteOrganizationById(organizationId: string): Promise<void> {
  if (!organizationId) {
    return;
  }
  await withPgClient(async (client) => {
    await client.query(`DELETE FROM "faults" WHERE organization_id = $1`, [organizationId]);
    await client.query(`DELETE FROM "organizations" WHERE id = $1`, [organizationId]);
  });
}
