import type { Activity, ActivityType, RecordRow } from "@/db/schema";
import { advantage } from "./activities";
import { computeChallenge } from "./challenge";
import { buildFeed, buildViews, type PublicPlayer } from "./data";
import { todayParis } from "./week";

export type DigestEvent = {
  id: number;
  kind: "taken" | "lead" | "progress" | "forMe";
  zone: { slug: string; name: string; type: ActivityType };
  player: PublicPlayer;
  value: number;
  /** Écart avec le record battu (reprise) ou le précédent record du pilote (progression) */
  gap: number | null;
  /** Celui qui a perdu la tête */
  from: PublicPlayer | null;
  addedAt: string;
};

export type Digest = {
  since: string;
  /** Records qu'on m'a repris */
  taken: DigestEvent[];
  /** Autres nouveautés : prises de tête entre les autres, progressions, scores ajoutés pour moi */
  others: DigestEvent[];
  newPlayers: PublicPlayer[];
  challenge: {
    zone: { slug: string; name: string };
    end: string;
    newWeek: boolean;
    myRank: number | null;
    leader: { name: string; value: number; type: ActivityType } | null;
    myGap: number | null;
  } | null;
};

type Data = {
  activities: Activity[];
  players: (PublicPlayer & { createdAt?: Date })[];
  records: RecordRow[];
};

/** Ce qui s'est passé depuis `since` du point de vue du pilote `meId` */
export function computeDigest({ activities, players, records }: Data, meId: number, since: Date): Digest {
  const feed = buildFeed(activities, players, records);
  const views = buildViews(activities, players, records);
  const leaderNow = new Map(views.map((v) => [v.id, v.standings[0]?.player.id]));
  const viewById = new Map(views.map((v) => [v.id, v]));
  const taken: DigestEvent[] = [];
  const others: DigestEvent[] = [];
  const takenZones = new Set<number>();

  for (const f of feed) {
    if (f.record.createdAt <= since) continue;
    const base = {
      id: f.record.id,
      zone: { slug: f.activity.slug, name: f.activity.nameFr, type: f.activity.type },
      player: f.player,
      value: f.record.value,
      from: f.tookFrom,
      addedAt: f.record.createdAt.toISOString(),
    };
    if (f.player.id === meId) {
      // Mes scores saisis par quelqu'un d'autre (capture qui me montre aussi) ; les miens, je les connais
      if (!f.record.addedBy || f.record.addedBy === meId) continue;
      others.push({ ...base, kind: "forMe", gap: f.previous ? advantage(f.activity.type, f.record.value, f.previous.value) : null });
    } else if (f.tookFrom?.id === meId) {
      // Seulement les zones que j'ai encore perdues, une fois chacune (le fil va du plus récent au plus ancien)
      if (leaderNow.get(f.activity.id) !== meId && !takenZones.has(f.activity.id)) {
        takenZones.add(f.activity.id);
        // Situation actuelle : le record du leader aujourd'hui et mon écart avec lui
        const v = viewById.get(f.activity.id)!;
        const lead = v.standings[0];
        const mine = v.standings.find((s) => s.player.id === meId);
        taken.push({
          ...base,
          kind: "taken",
          player: lead.player,
          value: lead.best.value,
          gap: mine ? advantage(f.activity.type, lead.best.value, mine.best.value) : f.leadGap,
        });
      }
    } else if ((f.tookFrom || !f.previous) && leaderNow.get(f.activity.id) === f.player.id) {
      // Prise de tête qu'il détient encore
      others.push({ ...base, kind: "lead", gap: f.leadGap });
    } else {
      // Score sous le record actuel : progression, ou premier score sans la tête
      others.push({ ...base, kind: "progress", gap: f.previous ? advantage(f.activity.type, f.record.value, f.previous.value) : null });
    }
  }

  const newPlayers = players.filter((p) => p.id !== meId && p.createdAt && p.createdAt > since);

  const c = computeChallenge(views, records, players);
  let challenge: Digest["challenge"] = null;
  if (c) {
    const idx = c.ranking.findIndex((e) => e.player.id === meId && e.best);
    const lead = c.ranking[0]?.best ? c.ranking[0] : null;
    const mine = idx >= 0 ? c.ranking[idx].best : null;
    challenge = {
      zone: { slug: c.zone.slug, name: c.zone.nameFr },
      end: c.week.end,
      newWeek: todayParis(since) < c.week.start,
      myRank: idx >= 0 ? idx + 1 : null,
      leader: lead?.best ? { name: lead.player.name, value: lead.best.value, type: c.zone.type } : null,
      myGap: mine && lead?.best && idx > 0 ? advantage(c.zone.type, mine.value, lead.best.value) : null,
    };
  }

  const recent = (a: DigestEvent, b: DigestEvent) => b.addedAt.localeCompare(a.addedAt);
  // Une ligne par pilote et par zone (la plus récente), et rien sur les zones déjà signalées comme reprises
  const seen = new Set<string>();
  const lines = others.sort(recent).filter((e) => {
    const key = `${e.player.id}:${e.zone.slug}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return !taken.some((t) => t.zone.slug === e.zone.slug && t.player.id === e.player.id);
  });
  return { since: since.toISOString(), taken: taken.sort(recent), others: lines.slice(0, 12), newPlayers, challenge };
}

/** La fenêtre s'ouvre au premier passage de la journée, ou dès qu'un record du pilote a été battu */
export function shouldShowDigest(digest: Digest, lastSeen: Date | null) {
  if (!lastSeen) return true;
  return todayParis(lastSeen) !== todayParis() || digest.taken.length > 0;
}
