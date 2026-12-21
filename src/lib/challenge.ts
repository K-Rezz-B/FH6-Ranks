import type { RecordRow, WeekPerk } from "@/db/schema";
import { advantage, beats } from "./activities";
import type { ActivityView, PublicPlayer } from "./data";
import { currentWeek, pickOfTheWeek } from "./week";

/** Le défi de la semaine existe depuis cette semaine-là : rien n'est compté avant */
export const CHALLENGE_START = "2026-12-14";

export type ChallengeEntry = { player: PublicPlayer; best: RecordRow | null; runs: number };

export type Challenge = {
  week: { start: string; end: string; index: number };
  zone: ActivityView;
  /** Zone tirée au sort, remplacée si le champion a choisi la zone */
  drawn: ActivityView;
  /** Privilège choisi par le champion pour cette semaine */
  perk: WeekPerk | null;
  /** Meilleur run de chacun posé pendant la semaine ; ceux qui n'ont pas roulé à la fin */
  ranking: ChallengeEntry[];
};

/** Défi d'une semaine : une zone de drift tirée sans répétition, ou celle choisie par le champion */
export function computeChallenge(
  views: ActivityView[],
  records: RecordRow[],
  players: PublicPlayer[],
  offset = 0,
  perks: WeekPerk[] = [],
): Challenge | null {
  const week = currentWeek(new Date(), offset);
  const drawn = pickOfTheWeek(
    views.filter((v) => v.type === "drift"),
    week.index,
  );
  if (!drawn) return null;
  const perk = perks.find((p) => p.weekStart === week.start) ?? null;
  const chosen = perk?.kind === "zone" ? views.find((v) => v.id === perk.activityId) : undefined;
  const zone = chosen ?? drawn;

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
  return { week, zone, drawn, perk, ranking };
}

/** Les trois zones proposées au champion : celle du tirage et deux autres, sans celle de la semaine passée */
export function zoneCandidates(views: ActivityView[], c: Challenge, lastZoneId: number | null): ActivityView[] {
  const pool = views.filter((v) => v.type === "drift" && v.id !== c.drawn.id && v.id !== lastZoneId);
  let seed = (c.week.index * 2654435761) >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [c.drawn, ...pool.slice(0, 2)];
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
export function computePalmares(views: ActivityView[], records: RecordRow[], players: PublicPlayer[], perks: WeekPerk[] = []): Palmares {
  const done: Challenge[] = [];
  for (let off = -1; off > -520; off--) {
    const c = computeChallenge(views, records, players, off, perks);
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

/** Le privilège ne change plus dès que quelqu'un a roulé sur le défi après le choix */
export function perkLocked(c: Challenge, records: RecordRow[]) {
  const perk = c.perk;
  if (!perk) return false;
  return records.some(
    (r) => r.activityId === c.zone.id && r.achievedOn >= c.week.start && r.achievedOn <= c.week.end && r.createdAt > perk.chosenAt,
  );
}

/** Code de partage du jeu, groupé par trois chiffres */
export function formatTuneCode(code: string) {
  return code.replace(/\D/g, "").replace(/(\d{3})(?=\d)/g, "$1 ");
}

/** Résumé en une ligne du privilège de la semaine */
export function perkSummary(perk: WeekPerk | null) {
  if (!perk) return null;
  if (perk.kind === "car") return `Voiture imposée : ${perk.car}`;
  if (perk.kind === "tune") return `Réglages imposés : ${perk.car}, code ${formatTuneCode(perk.tuneCode ?? "")}`;
  return "Zone choisie par le champion";
}
