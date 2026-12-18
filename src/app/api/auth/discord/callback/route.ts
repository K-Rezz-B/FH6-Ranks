import { and, eq, gt, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { createSession, currentPlayer } from "@/lib/auth";
import { PLAYER_COLORS } from "@/lib/colors";
import { fetchDiscordUser } from "@/lib/discord";
import { hashInvite } from "@/lib/invites";

const OAUTH_COOKIE = "fh6_oauth";

type Pending = { state: string; intent: "login" | "link" | "invite"; token: string; next: string };

export async function GET(request: Request) {
  const url = new URL(request.url);
  const fail = (code: string, to = "/connexion") => {
    const res = NextResponse.redirect(new URL(`${to}?erreur=${code}`, url.origin));
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/discord" });
    return res;
  };

  let pending: Pending;
  try {
    pending = JSON.parse((await cookies()).get(OAUTH_COOKIE)?.value ?? "");
  } catch {
    return fail("session");
  }
  const code = url.searchParams.get("code");
  if (!code || url.searchParams.get("state") !== pending.state) return fail("session");

  let user;
  try {
    user = await fetchDiscordUser(url.origin, code);
  } catch {
    return fail("discord");
  }

  const [linked] = await db().select().from(schema.players).where(eq(schema.players.discordId, user.id));

  // Lier Discord au pilote déjà connecté
  if (pending.intent === "link") {
    const me = await currentPlayer();
    if (!me) return fail("session");
    if (linked && linked.id !== me.id) return fail("deja-lie", "/profil");
    await db()
      .update(schema.players)
      .set({ discordId: user.id, discordAvatar: user.avatar, codeHash: null })
      .where(eq(schema.players.id, me.id));
    return done(url, "/profil?lie=1");
  }

  // Compte Discord déjà connu : connexion directe, quelle que soit l'intention
  if (linked) {
    await db().update(schema.players).set({ discordAvatar: user.avatar }).where(eq(schema.players.id, linked.id));
    await createSession(linked.id);
    return done(url, pending.next);
  }

  if (pending.intent !== "invite") return fail("inconnu");

  // Invitation : crée le pilote et consomme le lien
  const [invite] = await db()
    .select()
    .from(schema.invites)
    .where(
      and(
        eq(schema.invites.tokenHash, hashInvite(pending.token)),
        isNull(schema.invites.usedAt),
        gt(schema.invites.expiresAt, new Date()),
      ),
    );
  if (!invite) return fail("invitation");

  const players = await db().select({ name: schema.players.name, color: schema.players.color }).from(schema.players);
  const base = (user.global_name || user.username).slice(0, 28).trim() || "Pilote";
  let name = base;
  for (let i = 2; players.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) name = `${base} ${i}`;
  const color =
    PLAYER_COLORS.find((c) => !players.some((p) => p.color.toLowerCase() === c.hex))?.hex ?? PLAYER_COLORS[0].hex;

  const [created] = await db()
    .insert(schema.players)
    .values({ name, color, discordId: user.id, discordAvatar: user.avatar })
    .returning({ id: schema.players.id });
  await db()
    .update(schema.invites)
    .set({ usedBy: created.id, usedAt: new Date() })
    .where(eq(schema.invites.id, invite.id));
  await createSession(created.id);
  return done(url, "/profil?bienvenue=1");
}

function done(url: URL, to: string) {
  const res = NextResponse.redirect(new URL(to, url.origin));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/api/auth/discord" });
  return res;
}
