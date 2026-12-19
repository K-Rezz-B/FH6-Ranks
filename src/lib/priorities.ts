import { advantage } from "./activities";
import type { ActivityView, Standing } from "./data";

export type ChaseItem = {
  zone: ActivityView;
  mine: Standing;
  leader: Standing;
  /** Écart avec le leader, négatif (dans l'unité de la zone) */
  gap: number;
  /** Écart relatif au record, entre 0 et 1 */
  gapPct: number;
};

/** Zones où le pilote a un score mais n'est pas en tête, de la plus facile à reprendre à la plus dure */
export function zonesToRetake(views: ActivityView[], playerId: number): ChaseItem[] {
  const items: ChaseItem[] = [];
  for (const zone of views) {
    const leader = zone.standings[0];
    const mine = zone.standings.find((s) => s.player.id === playerId);
    if (!leader || !mine || leader.player.id === playerId) continue;
    const gap = advantage(zone.type, mine.best.value, leader.best.value);
    const gapPct = Math.abs(gap) / Math.abs(leader.best.value || 1);
    items.push({ zone, mine, leader, gap, gapPct });
  }
  return items.sort((a, b) => a.gapPct - b.gapPct);
}

export function formatPct(p: number) {
  const pct = p * 100;
  return `−${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: pct < 10 ? 1 : 0 }).format(pct)} %`;
}

