import type { RecordRow, WeekCar } from "@/db/schema";
import { advantage, beats } from "./activities";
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

export type WeekResult = {
  challenge: Challenge;
  winner: ChallengeEntry | null;
  /** Avance du vainqueur sur le deuxième */
  gap: number | null;
  /** Semaines gagnées d'affilée par le vainqueur, celle-ci comprise */
  streak: number;
};

export type Palmares = {
  /** Semaines terminées depuis le lancement, de la plus récente à la plus ancienne */
  weeks: WeekResult[];
  wins: Map<number, number>;
  bestStreak: Map<number, number>;
  /** Vainqueur de la semaine dernière : il porte la couronne et impose la voiture cette semaine */
  champion: { player: PublicPlayer; streak: number; result: WeekResult } | null;
};

/** Vainqueur de chaque semaine terminée, victoires et séries de chacun */
export function computePalmares(views: ActivityView[], records: RecordRow[], players: PublicPlayer[]): Palmares {
  const done: Challenge[] = [];
  for (let off = -1; off > -520; off--) {
    const c = computeChallenge(views, records, players, off);
    if (!c || c.week.start < CHALLENGE_START) break;
    done.push(c);
  }

  const wins = new Map(players.map((p) => [p.id, 0]));
  const bestStreak = new Map(players.map((p) => [p.id, 0]));
  const weeks: WeekResult[] = [];
  let prev: WeekResult | null = null;
  for (const c of done.reverse()) {
    const first = c.ranking[0]?.best ? c.ranking[0] : null;
    const second = c.ranking[1]?.best ? c.ranking[1] : null;
    const streak = first ? (prev?.winner?.player.id === first.player.id ? prev.streak + 1 : 1) : 0;
    const r: WeekResult = {
      challenge: c,
      winner: first,
      gap: first?.best && second?.best ? advantage(c.zone.type, first.best.value, second.best.value) : null,
      streak,
    };
    if (first) {
      wins.set(first.player.id, (wins.get(first.player.id) ?? 0) + 1);
      bestStreak.set(first.player.id, Math.max(bestStreak.get(first.player.id) ?? 0, streak));
    }
    weeks.push(r);
    prev = r;
  }
  weeks.reverse();

  const last = weeks[0];
  const champion = last?.winner ? { player: last.winner.player, streak: last.streak, result: last } : null;
  return { weeks, wins, bestStreak, champion };
}

/** Une fois que quelqu'un a roulé après le choix de la voiture, elle ne change plus de la semaine */
export function carLocked(car: WeekCar | undefined, c: Challenge, records: RecordRow[]) {
  if (!car) return false;
  return records.some(
    (r) => r.activityId === c.zone.id && r.achievedOn >= c.week.start && r.achievedOn <= c.week.end && r.createdAt > car.chosenAt,
  );
}
