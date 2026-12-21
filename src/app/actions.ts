"use server";

import bcrypt from "bcryptjs";
import { and, eq, ilike, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { parseValue } from "@/lib/activities";
import { createSession, destroySession, requirePlayer } from "@/lib/auth";
import { computeChallenge, perkLocked, zoneCandidates } from "@/lib/challenge";
import { isHexColor } from "@/lib/colors";
import { buildViews, loadAll } from "@/lib/data";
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

type CaptureInput = {
  activityId: number;
  achievedOn: string;
  youtubeUrl?: string;
  proofUrl?: string;
  rows: { playerId: number; value: string }[];
};

/**
 * Valide et enregistre les scores d'une capture (une activité, plusieurs pilotes).
 * Un score déjà présent (même activité, même pilote, même valeur) est ignoré.
 */
async function saveCapture(meId: number, input: CaptureInput) {
  const [activity] = await db().select().from(schema.activities).where(eq(schema.activities.id, Number(input.activityId)));
  if (!activity) return { error: "Choisis une activité" } as const;
  if (!Array.isArray(input.rows) || input.rows.length === 0) return { error: "Ajoute au moins un score" } as const;

  const achievedOn = input.achievedOn || todayParis();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(achievedOn) || achievedOn > todayParis())
    return { error: "La date ne peut pas être dans le futur" } as const;
  const youtubeUrl = (input.youtubeUrl ?? "").trim();
  if (youtubeUrl && !parseYoutube(youtubeUrl)) return { error: "Ce lien YouTube n'est pas reconnu" } as const;
  const proofUrl = (input.proofUrl ?? "").trim();
  if (proofUrl && !/^captures\/[\w.-]+$/.test(proofUrl)) return { error: "Capture invalide, renvoie-la" } as const;

  const players = await db().select({ id: schema.players.id, name: schema.players.name }).from(schema.players);
  const parsed: { playerId: number; value: number }[] = [];
  for (const r of input.rows) {
    const player = players.find((p) => p.id === Number(r.playerId));
    if (!player) return { error: "Pilote inconnu" } as const;
    const value = parseValue(activity.type, String(r.value ?? ""));
    if (value === null) return { error: `Le score de ${player.name} n'est pas lisible` } as const;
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
          youtubeUrl: p.playerId === meId && youtubeUrl ? youtubeUrl : null,
          proofUrl: proofUrl || null,
          addedBy: meId,
        })),
      );
  }
  return { activity, added: fresh.length, skipped: parsed.length - fresh.length } as const;
}

/** Formulaire « Nouveau record » : une capture ou une saisie à la main */
export async function addRecords(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePlayer();
  let rows: CaptureInput["rows"];
  try {
    rows = JSON.parse(str(fd, "rows") || "[]");
  } catch {
    return { error: "Scores illisibles, réessaie" };
  }
  const res = await saveCapture(me.id, {
    activityId: Number(fd.get("activityId")),
    achievedOn: str(fd, "achievedOn"),
    youtubeUrl: str(fd, "youtubeUrl"),
    proofUrl: str(fd, "proofUrl"),
    rows,
  });
  if ("error" in res) return { error: res.error };
  revalidatePath("/", "layout");
  redirect(`/zones/${res.activity.slug}?ajoutes=${res.added}&ignores=${res.skipped}`);
}

export type BulkResult = {
  /** Résultat par capture, dans l'ordre reçu */
  items: { key: string; zone?: string; slug?: string; added?: number; skipped?: number; error?: string }[];
};

/** Import en lot : plusieurs captures enregistrées d'un coup, dans l'ordre chronologique */
export async function addRecordsBulk(payload: (CaptureInput & { key: string })[]): Promise<BulkResult> {
  const me = await requirePlayer();
  const sorted = [...payload].sort((a, b) => a.achievedOn.localeCompare(b.achievedOn));
  const items: BulkResult["items"] = [];
  for (const p of sorted) {
    const res = await saveCapture(me.id, p);
    items.push("error" in res ? { key: p.key, error: res.error } : { key: p.key, zone: res.activity.nameFr, slug: res.activity.slug, added: res.added, skipped: res.skipped });
  }
  revalidatePath("/", "layout");
  return { items };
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

/* ---------- Récapitulatif ---------- */

/** Le pilote a lu « Depuis ta dernière visite » : la prochaine fenêtre partira de maintenant */
export async function markDigestSeen() {
  const me = await requirePlayer();
  await db().update(schema.players).set({ lastSeenAt: new Date() }).where(eq(schema.players.id, me.id));
}

/* ---------- Privilège du champion ---------- */

/**
 * Le vainqueur de la semaine dernière choisit un seul privilège pour le défi de cette semaine :
 * voiture imposée, réglages imposés ou zone parmi trois
 */
export async function setWeekPerk(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requirePlayer();
  const kind = str(fd, "kind");
  const { activities, players, records, perks, palmares } = await loadAll();
  if (palmares.champion?.player.id !== me.id) return { error: "Seul le vainqueur de la semaine dernière choisit le privilège" };
  const views = buildViews(activities, players, records);
  const c = computeChallenge(views, records, players, 0, perks);
  if (!c) return { error: "Pas de défi cette semaine" };
  if (perkLocked(c, records)) return { error: "Quelqu'un a déjà roulé depuis ton choix : il ne change plus cette semaine" };

  const values = { weekStart: c.week.start, chosenBy: me.id, chosenAt: new Date(), car: null as string | null, tuneCode: null as string | null, activityId: null as number | null };
  const car = str(fd, "car").replace(/\s+/g, " ");
  if (kind === "car" || kind === "tune") {
    if (car.length < 2 || car.length > 60) return { error: "Indique la voiture, en 60 caractères au plus" };
    values.car = car;
  }
  if (kind === "tune") {
    const code = str(fd, "tuneCode").replace(/\D/g, "");
    if (code.length < 6 || code.length > 12) return { error: "Le code de partage des réglages fait 9 chiffres" };
    values.tuneCode = code;
  }
  if (kind === "zone") {
    const id = Number(fd.get("activityId"));
    const last = palmares.weeks[0]?.challenge.zone.id ?? null;
    if (!zoneCandidates(views, c, last).some((z) => z.id === id)) return { error: "Choisis une des trois zones proposées" };
    values.activityId = id;
  }
  if (kind !== "car" && kind !== "tune" && kind !== "zone") return { error: "Choisis un privilège" };

  await db()
    .insert(schema.weekPerks)
    .values({ ...values, kind })
    .onConflictDoUpdate({ target: schema.weekPerks.weekStart, set: { ...values, kind } });
  revalidatePath("/", "layout");
  return { ok: "Privilège enregistré" };
}
