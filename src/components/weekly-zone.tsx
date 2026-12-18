import Link from "next/link";
import type { RecordRow } from "@/db/schema";
import { advantage, beats, formatGap, formatWithUnit } from "@/lib/activities";
import type { ActivityView, PublicPlayer } from "@/lib/data";
import { currentWeek, formatShortDate, pickOfTheWeek, todayParis } from "@/lib/week";

export function WeeklyZone({
  views,
  records,
  players,
}: {
  views: ActivityView[];
  records: RecordRow[];
  players: PublicPlayer[];
}) {
  const week = currentWeek();
  const zone = pickOfTheWeek(
    views.filter((v) => v.type === "drift"),
    week.index,
  );
  if (!zone) return null;

  // Meilleur run de chacun posé pendant la semaine
  const best = new Map<number, RecordRow>();
  for (const r of records) {
    if (r.activityId !== zone.id || r.achievedOn < week.start || r.achievedOn > week.end) continue;
    const cur = best.get(r.playerId);
    if (!cur || beats(zone.type, r.value, cur.value)) best.set(r.playerId, r);
  }
  const byId = new Map(players.map((p) => [p.id, p]));
  const ranking = [...best.values()]
    .sort((a, b) => (beats(zone.type, a.value, b.value) ? -1 : 1))
    .map((r) => ({ r, p: byId.get(r.playerId)! }))
    .filter((x) => x.p);

  const daysLeft = Math.max(
    0,
    Math.round((Date.parse(`${week.end}T00:00:00Z`) - Date.parse(`${todayParis()}T00:00:00Z`)) / 86400000),
  );

  return (
    <section className="rounded-2xl bg-card p-5 hairline">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-ink-2">Zone de la semaine</h2>
        <span className="num text-[12px] text-ink-3">
          {formatShortDate(week.start)} → {formatShortDate(week.end)}
        </span>
      </div>
      <Link
        href={`/zones/${zone.slug}`}
        className="mt-3 block text-[22px] leading-7 font-medium hover:underline hover:underline-offset-4"
      >
        {zone.nameFr}
      </Link>
      <p className="mt-1 text-ink-2">
        {zone.region} · {daysLeft === 0 ? "dernier jour" : `encore ${daysLeft} j`}
      </p>

      <div className="mt-4 border-t border-line pt-3">
        {ranking.length === 0 ? (
          <p className="text-ink-3">Personne n'a encore roulé cette semaine</p>
        ) : (
          <ol className="flex flex-col">
            {ranking.map(({ r, p }, i) => (
              <li key={p.id} className="flex h-9 items-center gap-3">
                <span className="num w-4 text-ink-3">{i + 1}</span>
                <span className="h-3.5 w-[3px] rounded-full" style={{ background: p.color }} />
                <span className="truncate">{p.name}</span>
                <span className="num ml-auto">{formatWithUnit(zone.type, r.value)}</span>
                {i > 0 && (
                  <span className="num w-20 text-right text-[12px] text-ink-3">
                    {formatGap(zone.type, advantage(zone.type, r.value, ranking[0].r.value))}
                  </span>
                )}
                {i === 0 && <span className="w-20" />}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
