"use server";

import bcrypt from "bcryptjs";
import { and, eq, ilike, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { parseValue } from "@/lib/activities";
import { createSession, destroySession, requirePlayer } from "@/lib/auth";
import { isHexColor } from "@/lib/colors";
import { INVITE_DAYS, newInviteToken } from "@/lib/invites";
import { todayParis } from "@/lib/week";
import { parseYoutube } from "@/lib/youtube";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/* ---------- Connexion ---------- */

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const playerId = Number(fd.get("playerId"));
  const code = str(fd, "code");
  if (!playerId || !code) return { error: "Choisis ton pseudo et tape ton code" };

  const [player] = await db().select().from(schema.players).where(eq(schema.players.id, playerId));
  // Un pilote qui a lié Discord ne peut plus se connecter avec son ancien code
  const ok = player?.codeHash && !player.discordId ? await bcrypt.compare(code, player.codeHash) : false;
  if (!ok) {
    await new Promise((r) => setTimeout(r, 800));
    return { error: "Code incorrect" };
  }
  await createSession(player.id);
  const next = str(fd, "next");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

/* ---------- Records ---------- */

/**
 * Enregistre un ou plusieurs scores d'une même activité (par exemple tous ceux lus sur une capture).
 * Champ « rows » : JSON [{ playerId, value }], value étant le texte tapé ou lu.
 * Un score déjà présent (même activité, même pilote, même valeur) est ignoré.
 */
export async function addRecords(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePlayer();
  const activityId = Number(fd.get("activityId"));
  const [activity] = await db().select().from(schema.activities).where(eq(schema.activities.id, activityId));
  if (!activity) return { error: "Choisis une activité" };

  let rows: { playerId: number; value: string }[];
  try {
    rows = JSON.parse(str(fd, "rows") || "[]");
  } catch {
    return { error: "Scores illisibles, réessaie" };
  }
  if (!Array.isArray(rows) || rows.length === 0) return { error: "Ajoute au moins un score" };

  const achievedOn = str(fd, "achievedOn") || todayParis();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(achievedOn) || achievedOn > todayParis())
    return { error: "La date ne peut pas être dans le futur" };

  const youtubeUrl = str(fd, "youtubeUrl");
  if (youtubeUrl && !parseYoutube(youtubeUrl)) return { error: "Ce lien YouTube n'est pas reconnu" };

  const proofUrl = str(fd, "proofUrl");
  if (proofUrl && !/^captures\/[\w.-]+$/.test(proofUrl)) return { error: "Capture invalide, renvoie-la" };

  const players = await db().select({ id: schema.players.id, name: schema.players.name }).from(schema.players);
  const parsed: { playerId: number; value: number }[] = [];
  for (const r of rows) {
    const player = players.find((p) => p.id === Number(r.playerId));
    if (!player) return { error: "Pilote inconnu" };
    const value = parseValue(activity.type, String(r.value ?? ""));
    if (value === null) return { error: `Le score de ${player.name} n'est pas lisible` };
    parsed.push({ playerId: player.id, value });
  }

  const existing = await db()
    .select({ playerId: schema.records.playerId, value: schema.records.value })
    .from(schema.records)
    .where(eq(schema.records.activityId, activity.id));
  const fresh = parsed.filter((p) => !existing.some((e) => e.playerId === p.playerId && e.value === p.value));

  if (fresh.length) {
    await db()
      .insert(schema.records)
      .values(
        fresh.map((p) => ({
          activityId: activity.id,
          playerId: p.playerId,
          value: p.value,
          achievedOn,
          // La vidéo appartient à celui qui poste ; la capture prouve tous les scores qu'elle montre
          youtubeUrl: p.playerId === me.id && youtubeUrl ? youtubeUrl : null,
          proofUrl: proofUrl || null,
        })),
      );
  }

  revalidatePath("/", "layout");
  redirect(`/zones/${activity.slug}?ajoutes=${fresh.length}&ignores=${parsed.length - fresh.length}`);
}

export async function updateRecordVideo(recordId: number, youtubeUrl: string): Promise<FormState> {
  const me = await requirePlayer();
  const url = youtubeUrl.trim();
  if (url && !parseYoutube(url)) return { error: "Ce lien YouTube n'est pas reconnu" };
  await db()
    .update(schema.records)
    .set({ youtubeUrl: url || null })
    .where(and(eq(schema.records.id, recordId), eq(schema.records.playerId, me.id)));
  revalidatePath("/", "layout");
  return { ok: "Vidéo enregistrée" };
}

export async function deleteRecord(recordId: number) {
  const me = await requirePlayer();
  await db()
    .delete(schema.records)
    .where(and(eq(schema.records.id, recordId), eq(schema.records.playerId, me.id)));
  revalidatePath("/", "layout");
}

/* ---------- Activités ---------- */

export async function renameActivity(activityId: number, nameFr: string): Promise<FormState> {
  await requirePlayer();
  const name = nameFr.trim();
  if (name.length < 2 || name.length > 80) return { error: "Nom trop court ou trop long" };
  await db().update(schema.activities).set({ nameFr: name }).where(eq(schema.activities.id, activityId));
  revalidatePath("/", "layout");
  return { ok: "Nom corrigé" };
}

export async function placeActivity(activityId: number, x: number | null, y: number | null) {
  await requirePlayer();
  const valid = (n: number | null) => n === null || (Number.isFinite(n) && n >= 0 && n <= 1);
  if (!valid(x) || !valid(y)) throw new Error("Position invalide");
  await db().update(schema.activities).set({ x, y }).where(eq(schema.activities.id, activityId));
  revalidatePath("/", "layout");
}

/* ---------- Joueurs ---------- */

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePlayer();
  const name = str(fd, "name");
  const color = str(fd, "color");
  if (name.length < 2 || name.length > 32) return { error: "Pseudo entre 2 et 32 caractères" };
  if (!isHexColor(color)) return { error: "Couleur invalide" };

  const [taken] = await db()
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(and(ilike(schema.players.name, name), ne(schema.players.id, me.id)));
  if (taken) return { error: "Ce pseudo est déjà pris" };

  await db().update(schema.players).set({ name, color }).where(eq(schema.players.id, me.id));
  revalidatePath("/", "layout");
  return { ok: "Profil enregistré" };
}

/** Crée un lien d'invitation à usage unique, valable quelques jours */
export async function createInvite(): Promise<{ url?: string; error?: string }> {
  const me = await requirePlayer();
  const { token, hash } = newInviteToken();
  await db()
    .insert(schema.invites)
    .values({ tokenHash: hash, createdBy: me.id, expiresAt: new Date(Date.now() + INVITE_DAYS * 86400000) });
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return { url: `${proto}://${host}/invitation/${token}` };
}
