import { Crown as CrownIcon } from "lucide-react";
import type { PublicPlayer } from "@/lib/data";

/** Couronne du vainqueur de la semaine dernière, portée jusqu'à la fin de la semaine en cours */
export function Crown({ player, size = 14, className = "" }: { player: Pick<PublicPlayer, "championStreak">; size?: number; className?: string }) {
  const streak = player.championStreak ?? 0;
  if (!streak) return null;
  const label = streak > 1 ? `Vainqueur du défi, ${streak} semaines de suite` : "Vainqueur du défi de la semaine dernière";
  return (
    <span title={label} className={`inline-flex shrink-0 items-center gap-0.5 align-[-2px] text-sodium ${className}`}>
      <CrownIcon size={size} strokeWidth={1.75} aria-label={label} />
      {streak > 1 && <span className="text-[11px] leading-none font-medium tabular-nums">×{streak}</span>}
    </span>
  );
}
