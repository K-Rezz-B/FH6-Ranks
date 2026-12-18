"use server";

import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { parseValue } from "@/lib/activities";
import { createSession, destroySession, requirePlayer } from "@/lib/auth";
import { isHexColor } from "@/lib/colors";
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
  const ok = player ? await bcrypt.compare(code, player.codeHash) : false;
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

export async function addRecord(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePlayer();
  const activityId = Number(fd.get("activityId"));
  const [activity] = await db()
    .select()
    .from(schema.activities)
    .where(eq(schema.activities.id, activityId));
  if (!activity) return { error: "Choisis une activité" };

  const value = parseValue(activity.type, str(fd, "value"));
  if (value === null) return { error: "Ce score n'est pas lisible" };

  const achievedOn = str(fd, "achievedOn") || todayParis();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(achievedOn) || achievedOn > todayParis())
    return { error: "La date ne peut pas être dans le futur" };

  const youtubeUrl = str(fd, "youtubeUrl");
  if (youtubeUrl && !parseYoutube(youtubeUrl)) return { error: "Ce lien YouTube n'est pas reconnu" };

  const proofUrl = str(fd, "proofUrl");
  if (proofUrl && !/^https:\/\/[\w.-]+\.public\.blob\.vercel-storage\.com\//.test(proofUrl))
    return { error: "Capture invalide, renvoie-la" };

  await db().insert(schema.records).values({
    activityId,
    playerId: me.id,
    value,
    achievedOn,
    youtubeUrl: youtubeUrl || null,
    proofUrl: proofUrl || null,
  });

  revalidatePath("/", "layout");
  redirect(`/zones/${activity.slug}`);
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
  const color = str(fd, "color");
  const code = str(fd, "code");
  if (!isHexColor(color)) return { error: "Couleur invalide" };
  if (code && code.length < 6) return { error: "Le code doit faire au moins 6 caractères" };

  await db()
    .update(schema.players)
    .set({ color, ...(code ? { codeHash: await bcrypt.hash(code, 10) } : {}) })
    .where(eq(schema.players.id, me.id));
  revalidatePath("/", "layout");
  return { ok: code ? "Couleur et code enregistrés" : "Couleur enregistrée" };
}

export async function createPlayer(_: FormState, fd: FormData): Promise<FormState> {
  await requirePlayer();
  const name = str(fd, "name");
  const color = str(fd, "color");
  const code = str(fd, "code");
  if (name.length < 2 || name.length > 32) return { error: "Pseudo entre 2 et 32 caractères" };
  if (!isHexColor(color)) return { error: "Couleur invalide" };
  if (code.length < 6) return { error: "Le code doit faire au moins 6 caractères" };

  const [taken] = await db()
    .select({ id: schema.players.id })
    .from(schema.players)
    .where(eq(schema.players.name, name));
  if (taken) return { error: "Ce pseudo existe déjà" };

  await db().insert(schema.players).values({ name, color, codeHash: await bcrypt.hash(code, 10) });
  revalidatePath("/", "layout");
  return { ok: `${name} peut maintenant se connecter` };
}

