import type { RecordRow } from "@/db/schema";
import { beats } from "./activities";
import type { ActivityView, PublicPlayer } from "./data";
import { currentWeek, pickOfTheWeek } from "./week";

/** Le défi de la semaine existe depuis cette semaine-là : rien n'est compté avant */
export const CHALLENGE_START = "2026-12-14";

export type ChallengeEntry = { player: PublicPlayer; best: RecordRow | null; runs: number };

export type Challenge = {
  week: { start: string; end: string; index: number };
  zone: ActivityView;
  /** Meilleur run de chacun posé pendant la semaine ; ceux qui n'ont pas roulé à la fin */
  ranking: ChallengeEntry[];
};

/** Défi d'une semaine : toujours une zone de drift, tirée sans répétition */
export function computeChallenge(
  views: ActivityView[],
  records: RecordRow[],
  players: PublicPlayer[],
  offset = 0,
): Challenge | null {
  const week = currentWeek(new Date(), offset);
  const zone = pickOfTheWeek(
    views.filter((v) => v.type === "drift"),
    week.index,
  );
  if (!zone) return null;

  const entries = new Map<number, ChallengeEntry>(players.map((p) => [p.id, { player: p, best: null, runs: 0 }]));
  for (const r of records) {
    if (r.activityId !== zone.id || r.achievedOn < week.start || r.achievedOn > week.end) continue;
    const e = entries.get(r.playerId);
    if (!e) continue;
    e.runs++;
    if (!e.best || beats(zone.type, r.value, e.best.value)) e.best = r;
  }
  const ranking = [...entries.values()].sort((a, b) => {
    if (a.best && b.best) return beats(zone.type, a.best.value, b.best.value) ? -1 : 1;
    return a.best ? -1 : b.best ? 1 : 0;
  });
  return { week, zone, ranking };
}
