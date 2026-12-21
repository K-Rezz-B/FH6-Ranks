import "server-only";
import { asc } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import type { Activity, Player, RecordRow } from "@/db/schema";
import { advantage, beats } from "./activities";
import { computePalmares } from "./challenge";

export type PublicPlayer = Pick<Player, "id" | "name" | "color"> & {
  /** Vainqueur de la semaine dernière : nombre de semaines gagnées d'affilée */
  championStreak?: number;
};

export type Standing = {
  player: PublicPlayer;
  best: RecordRow;
  attempts: number;
};

export type ActivityView = Activity & {
  standings: Standing[];
  lastAt: string | null;
};

export type FeedItem = {
  record: RecordRow;
  activity: Activity;
  player: PublicPlayer;
  /** Joueur à qui le record a été repris, s'il y en a un */
  tookFrom: PublicPlayer | null;
  /** Avance prise sur le record qu'il bat, quand il reprend la tête */
  leadGap: number | null;
  /** Amélioration par rapport au précédent record du même joueur */
  previous: RecordRow | null;
};

/** Toutes les données du site, chargées une fois par requête ; le champion en titre est marqué */
export const loadAll = cache(async () => {
  const [activities, players, records, perks] = await Promise.all([
    db().select().from(schema.activities).orderBy(asc(schema.activities.id)),
    db()
      .select({ id: schema.players.id, name: schema.players.name, color: schema.players.color, createdAt: schema.players.createdAt })
      .from(schema.players)
      .orderBy(asc(schema.players.createdAt)),
    db()
      .select()
      .from(schema.records)
      .orderBy(asc(schema.records.achievedOn), asc(schema.records.createdAt)),
    db().select().from(schema.weekPerks),
  ]);
  const palmares = computePalmares(buildViews(activities, players, records), records, players, perks);
  const champion = palmares.champion && players.find((p) => p.id === palmares.champion!.player.id);
  if (champion) (champion as PublicPlayer).championStreak = palmares.champion!.streak;
  return { activities, players: players as (typeof players[number] & PublicPlayer)[], records, perks, palmares };
});

export function computeStandings(
  activity: Activity,
  records: RecordRow[],
  playersById: Map<number, PublicPlayer>,
): Standing[] {
  const byPlayer = new Map<number, Standing>();
  for (const r of records) {
    if (r.activityId !== activity.id) continue;
    const player = playersById.get(r.playerId);
    if (!player) continue;
    const cur = byPlayer.get(r.playerId);
    if (!cur) byPlayer.set(r.playerId, { player, best: r, attempts: 1 });
    else {
      cur.attempts++;
      if (beats(activity.type, r.value, cur.best.value)) cur.best = r;
    }
  }
  return [...byPlayer.values()].sort((a, b) =>
    a.best.value === b.best.value
      ? a.best.achievedOn.localeCompare(b.best.achievedOn)
      : beats(activity.type, a.best.value, b.best.value)
        ? -1
        : 1,
  );
}

export function buildViews(
  activities: Activity[],
  players: PublicPlayer[],
  records: RecordRow[],
): ActivityView[] {
  const playersById = new Map(players.map((p) => [p.id, p]));
  return activities.map((a) => {
    const own = records.filter((r) => r.activityId === a.id);
    return {
      ...a,
      standings: computeStandings(a, own, playersById),
      lastAt: own.at(-1)?.achievedOn ?? null,
    };
  });
}

/** Rejoue l'historique pour savoir, à chaque record, qui menait avant lui */
export function buildFeed(
  activities: Activity[],
  players: PublicPlayer[],
  records: RecordRow[],
): FeedItem[] {
  const playersById = new Map(players.map((p) => [p.id, p]));
  const activitiesById = new Map(activities.map((a) => [a.id, a]));
  const leader = new Map<number, RecordRow>();
  const lastOwn = new Map<string, RecordRow>();
  const items: FeedItem[] = [];

  for (const r of records) {
    const activity = activitiesById.get(r.activityId);
    const player = playersById.get(r.playerId);
    if (!activity || !player) continue;
    const lead = leader.get(activity.id);
    const key = `${activity.id}:${player.id}`;
    const previous = lastOwn.get(key) ?? null;

    let tookFrom: PublicPlayer | null = null;
    let leadGap: number | null = null;
    if (!lead || beats(activity.type, r.value, lead.value)) {
      if (lead && lead.playerId !== player.id) {
        tookFrom = playersById.get(lead.playerId) ?? null;
        leadGap = advantage(activity.type, r.value, lead.value);
      }
      leader.set(activity.id, r);
    }
    if (!previous || beats(activity.type, r.value, previous.value)) lastOwn.set(key, r);

    items.push({ record: r, activity, player, tookFrom, leadGap, previous });
  }
  return items.reverse();
}

/** Date à laquelle le leader actuel a pris la tête (records triés par date) */
export function leaderSince(type: Activity["type"], records: RecordRow[]): string | null {
  let lead: RecordRow | null = null;
  let since: string | null = null;
  for (const r of records) {
    if (!lead || beats(type, r.value, lead.value)) {
      if (!lead || lead.playerId !== r.playerId) since = r.achievedOn;
      lead = r;
    }
  }
  return since;
}
