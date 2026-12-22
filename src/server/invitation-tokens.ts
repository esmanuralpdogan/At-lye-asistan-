import { createHash, randomBytes } from "node:crypto";

export const INVITATION_TTL_DAYS = 7;

export function hashInvitationToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function generateInvitationToken(): { rawToken: string; tokenHash: string } {
  const rawToken = randomBytes(32).toString("base64url");
  return {
    rawToken,
    tokenHash: hashInvitationToken(rawToken),
  };
}

export function buildInvitationUrl(rawToken: string): string {
  const baseUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${baseUrl}/davet/${encodeURIComponent(rawToken)}`;
}

export function getInvitationExpiryDate(): Date {
  return new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
}
