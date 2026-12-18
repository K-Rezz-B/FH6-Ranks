import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const INVITE_DAYS = 7;

export function newInviteToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashInvite(token) };
}

export function hashInvite(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
