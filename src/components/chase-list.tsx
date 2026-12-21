import Link from "next/link";
import { Play, Plus } from "lucide-react";
import { ACTIVITY_TYPES, formatGap } from "@/lib/activities";
import { formatPct, type ChaseItem } from "@/lib/priorities";
import { Value } from "./value";
import { Crown } from "./crown";

/** Zones où le pilote connecté est le plus près du leader */
export function ChaseList({ items, total }: { items: ChaseItem[]; total: number }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="text-ink-2">À reprendre en priorité</h2>
        {total > items.length && (
          <Link href="/zones?statut=a-reprendre" className="text-[13px] text-ink-3 hover:text-ink">
            Les {total} zones
          </Link>
        )}
      </div>
      {items.length === 0 ? (
        <p className="rounded-2xl bg-card px-5 py-4 text-ink-2 hairline">
          Tu mènes partout où tu as roulé. Pose des scores sur de nouvelles zones pour en trouver à reprendre.
        </p>
      ) : (
        <ol className="overflow-hidden rounded-2xl bg-card hairline">
          {items.map(({ zone, mine, leader, gap, gapPct }) => (
            <li key={zone.id} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-4 border-t border-line px-5 py-3 first:border-t-0">
              <span className="num text-[18px] text-sodium">{formatPct(gapPct)}</span>
              <div className="min-w-0">
                <Link href={`/zones/${zone.slug}`} className="block truncate text-ink hover:underline hover:underline-offset-4">
                  {zone.nameFr}
                </Link>
                <p className="truncate text-[13px] text-ink-3">
                  {ACTIVITY_TYPES[zone.type].label} · <span className="tabular-nums">{formatGap(zone.type, gap)}</span> derrière{" "}
                  <span style={{ color: leader.player.color }}>{leader.player.name}</span> <Crown player={leader.player} size={12} /> (
                  <Value type={zone.type} value={leader.best.value} className="text-ink-2" />, toi{" "}
                  <Value type={zone.type} value={mine.best.value} className="text-ink-2" />)
                </p>
              </div>
              <span className="flex items-center gap-1">
                {leader.best.youtubeUrl && (
                  <a
                    href={leader.best.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    title={`Voir le run de ${leader.player.name}`}
                    aria-label={`Voir le run de ${leader.player.name}`}
                    className="grid size-8 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-raised hover:text-ink"
                  >
                    <Play size={16} strokeWidth={1.5} />
                  </a>
                )}
                <Link
                  href={`/ajouter?zone=${zone.slug}`}
                  title="Poser un score"
                  aria-label={`Poser un score sur ${zone.nameFr}`}
                  className="grid size-8 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-raised hover:text-ink"
                >
                  <Plus size={16} strokeWidth={1.5} />
                </Link>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
