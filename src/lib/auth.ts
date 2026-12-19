import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

const COOKIE = "fh6_session";
const MAX_AGE = 60 * 60 * 24 * 180; // 180 jours

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET manquant ou trop court");
  return new TextEncoder().encode(s);
}

export async function createSession(playerId: number) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(playerId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Joueur connecté, ou null */
export async function currentPlayer() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const id = Number(payload.sub);
    if (!Number.isInteger(id)) return null;
    const [player] = await db()
      .select({
        id: schema.players.id,
        name: schema.players.name,
        color: schema.players.color,
        discordId: schema.players.discordId,
        discordAvatar: schema.players.discordAvatar,
        lastSeenAt: schema.players.lastSeenAt,
      })
      .from(schema.players)
      .where(eq(schema.players.id, id));
    return player ?? null;
  } catch {
    return null;
  }
}

export async function requirePlayer() {
  const player = await currentPlayer();
  if (!player) throw new Error("Connexion requise");
  return player;
}
