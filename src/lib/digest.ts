import type { Activity, ActivityType, RecordRow, WeekPerk } from "@/db/schema";
import { advantage } from "./activities";
import { computeChallenge, computePalmares, perkSummary } from "./challenge";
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
    /** Privilège du champion pour cette semaine, en une ligne */
    perk: string | null;
  } | null;
  /** Verdict de la semaine écoulée, quand le pilote ne l'a pas encore vu */
  lastWeek: {
    zone: { slug: string; name: string; type: ActivityType };
    start: string;
    end: string;
    winner: PublicPlayer;
    value: number;
    streak: number;
    isMe: boolean;
    myRank: number | null;
    /** Mon retard sur le vainqueur */
    myGap: number | null;
    /** Le deuxième et l'avance du vainqueur sur lui */
    runnerUp: { name: string; gap: number } | null;
    /** Le vainqueur n'a pas encore choisi son privilège pour cette semaine */
    choosePerk: boolean;
  } | null;
};

type Data = { activities: Activity[]; players: PublicPlayer[]; records: RecordRow[]; perks?: WeekPerk[] };

/** Ce qui compte pour le pilote `meId` depuis `since` : ses records battus et le défi de la semaine */
export function computeDigest({ activities, players, records, perks = [] }: Data, meId: number, since: Date): Digest {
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

  const c = computeChallenge(views, records, players, 0, perks);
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
      perk: perkSummary(c.perk),
    };
  }

  // Le verdict s'affiche à la première visite après la fin de la semaine
  let lastWeek: Digest["lastWeek"] = null;
  const last = computePalmares(views, records, players, perks).weeks[0];
  if (c && last?.winner?.best && todayParis(since) < c.week.start) {
    const lc = last.challenge;
    const t = lc.zone.type;
    const idx = lc.ranking.findIndex((e) => e.player.id === meId && e.best);
    const mine = idx >= 0 ? lc.ranking[idx].best! : null;
    const second = lc.ranking[1]?.best ? lc.ranking[1] : null;
    const isMe = last.winner.player.id === meId;
    lastWeek = {
      zone: { slug: lc.zone.slug, name: lc.zone.nameFr, type: t },
      start: lc.week.start,
      end: lc.week.end,
      winner: last.winner.player,
      value: last.winner.best.value,
      streak: last.streak,
      isMe,
      myRank: idx >= 0 ? idx + 1 : null,
      myGap: mine && !isMe ? advantage(t, mine.value, last.winner.best.value) : null,
      runnerUp: second && last.gap !== null ? { name: second.player.name, gap: last.gap } : null,
      choosePerk: isMe && !c.perk,
    };
  }

  taken.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  const me = players.find((p) => p.id === meId)!;
  return {
    since: since.toISOString(),
    me: { id: me.id, name: me.name, color: me.color, championStreak: me.championStreak },
    taken,
    challenge,
    lastWeek,
  };
}

/** La fenêtre s'ouvre au premier passage de la journée, ou dès qu'un record du pilote a été battu */
export function shouldShowDigest(digest: Digest, lastSeen: Date | null) {
  if (!lastSeen) return true;
  return todayParis(lastSeen) !== todayParis() || digest.taken.length > 0;
}
