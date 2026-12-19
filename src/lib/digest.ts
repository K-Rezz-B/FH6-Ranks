import type { Activity, ActivityType, RecordRow } from "@/db/schema";
import { advantage } from "./activities";
import { computeChallenge } from "./challenge";
import { buildFeed, buildViews, type PublicPlayer } from "./data";
import { todayParis } from "./week";

/** Un record qu'on m'a repris et que je n'ai pas encore récupéré */
export type TakenRecord = {
  id: number;
  zone: { slug: string; name: string; type: ActivityType };
  /** Leader actuel de la zone et son record */
  player: PublicPlayer;
  value: number;
  /** Son avance actuelle sur mon meilleur score */
  gap: number | null;
  /** Mon meilleur score sur la zone */
  mine: number | null;
  /** Écart relatif au record, entre 0 et 1 */
  pct: number | null;
  /** Vidéo de son run, s'il l'a liée */
  youtubeUrl: string | null;
  addedAt: string;
};

export type Digest = {
  since: string;
  me: PublicPlayer;
  taken: TakenRecord[];
  challenge: {
    zone: { slug: string; name: string };
    end: string;
    newWeek: boolean;
    myRank: number | null;
    leader: { name: string; value: number; type: ActivityType } | null;
    myGap: number | null;
  } | null;
};

type Data = { activities: Activity[]; players: PublicPlayer[]; records: RecordRow[] };

/** Ce qui compte pour le pilote `meId` depuis `since` : ses records battus et le défi de la semaine */
export function computeDigest({ activities, players, records }: Data, meId: number, since: Date): Digest {
  const feed = buildFeed(activities, players, records);
  const views = buildViews(activities, players, records);
  const viewById = new Map(views.map((v) => [v.id, v]));
  const taken: TakenRecord[] = [];
  const done = new Set<number>();

  // Le fil va du plus récent au plus ancien : une seule entrée par zone, la dernière reprise
  for (const f of feed) {
    if (f.record.createdAt <= since || f.tookFrom?.id !== meId || done.has(f.activity.id)) continue;
    const v = viewById.get(f.activity.id)!;
    const lead = v.standings[0];
    if (lead.player.id === meId) continue; // déjà récupéré
    done.add(f.activity.id);
    const mine = v.standings.find((s) => s.player.id === meId);
    taken.push({
      id: f.record.id,
      zone: { slug: f.activity.slug, name: f.activity.nameFr, type: f.activity.type },
      player: lead.player,
      value: lead.best.value,
      gap: mine ? advantage(f.activity.type, lead.best.value, mine.best.value) : f.leadGap,
      mine: mine?.best.value ?? null,
      pct: mine ? Math.abs(lead.best.value - mine.best.value) / Math.abs(lead.best.value || 1) : null,
      youtubeUrl: lead.best.youtubeUrl,
      addedAt: f.record.createdAt.toISOString(),
    });
  }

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

  taken.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const me = players.find((p) => p.id === meId)!;
  return { since: since.toISOString(), me: { id: me.id, name: me.name, color: me.color }, taken, challenge };
}

/** La fenêtre s'ouvre au premier passage de la journée, ou dès qu'un record du pilote a été battu */
export function shouldShowDigest(digest: Digest, lastSeen: Date | null) {
  if (!lastSeen) return true;
  return todayParis(lastSeen) !== todayParis() || digest.taken.length > 0;
}
