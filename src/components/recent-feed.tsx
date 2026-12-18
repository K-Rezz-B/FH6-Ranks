import Link from "next/link";
import { advantage, formatGap, formatWithUnit } from "@/lib/activities";
import type { FeedItem } from "@/lib/data";
import { formatShortDate } from "@/lib/week";

export function RecentFeed({ items }: { items: FeedItem[] }) {
  return (
    <section>
      <h2 className="mb-2 text-ink-2">Derniers runs</h2>
      {items.length === 0 ? (
        <p className="text-ink-3">Aucun record pour l'instant</p>
      ) : (
        <ul className="flex flex-col">
          {items.map(({ record, activity, player, tookFrom, previous }) => (
            <li key={record.id} className="border-t border-line py-3 first:border-t-0">
              <div className="flex items-baseline gap-2">
                <span className="h-3 w-[3px] shrink-0 self-center rounded-full" style={{ background: player.color }} />
                <span className="truncate">{player.name}</span>
                <span className="num ml-auto shrink-0 text-[12px] text-ink-3">
                  {formatShortDate(record.achievedOn)}
                </span>
              </div>
              <Link
                href={`/zones/${activity.slug}`}
                className="mt-0.5 block truncate pl-[11px] text-ink-2 hover:text-ink"
              >
                {activity.nameFr}
              </Link>
              <div className="mt-1 flex items-baseline gap-2 pl-[11px]">
                <span className="num">{formatWithUnit(activity.type, record.value)}</span>
                {tookFrom ? (
                  <span className="text-[13px] text-sodium">repris à {tookFrom.name}</span>
                ) : previous ? (
                  <span className="num text-[12px] text-ink-3">
                    {formatGap(activity.type, advantage(activity.type, record.value, previous.value))} sur son record
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
