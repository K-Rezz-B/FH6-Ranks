import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { EvolutionChart, type Series } from "@/components/evolution-chart";
import { RunHistory } from "@/components/run-history";
import { RenameActivity } from "@/components/rename-activity";
import { ZoneMiniMap } from "@/components/zone-mini-map";
import { ACTIVITY_TYPES, advantage, formatGap, formatWithUnit } from "@/lib/activities";
import { currentPlayer } from "@/lib/auth";
import { buildFeed, computeStandings, leaderSince, loadAll } from "@/lib/data";
import { daysBetween, formatDate, todayParis } from "@/lib/week";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { activities } = await loadAll();
  const a = activities.find((x) => x.slug === slug);
  return { title: a?.nameFr ?? "Zone" };
}

export default async function ZonePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ activities, players, records }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const activity = activities.find((a) => a.slug === slug);
  if (!activity) notFound();

  const playersById = new Map(players.map((p) => [p.id, p]));
  const own = records.filter((r) => r.activityId === activity.id);
  const standings = computeStandings(activity, own, playersById);
  const feed = buildFeed([activity], players, own);
  const today = todayParis();
  const cfg = ACTIVITY_TYPES[activity.type];

  const series: Series[] = players
    .map((p) => ({
      player: p,
      runs: own.filter((r) => r.playerId === p.id).map((r) => ({ id: r.id, date: r.achievedOn, value: r.value })),
    }))
    .filter((s) => s.runs.length > 0);

  const heldSince = leaderSince(activity.type, own);

  return (
    <div className="enter pt-6">
      <Link href="/" className="inline-flex h-8 items-center gap-2 text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Carte
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-ink-2">
            {cfg.label} · {activity.region}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <h1 className="text-[32px] leading-[1.15] font-medium">{activity.nameFr}</h1>
            {me && <RenameActivity id={activity.id} name={activity.nameFr} />}
          </div>
          {activity.nameEn !== activity.nameFr && <p className="mt-1 text-ink-3">{activity.nameEn}</p>}
        </div>
        {me && (
          <Link
            href={`/ajouter?zone=${activity.slug}`}
            className="press flex h-10 items-center gap-2 rounded-lg bg-raised px-4 hairline hover:bg-[#2a2a2d]"
          >
            <Plus size={16} strokeWidth={1.5} />
            Ajouter un run ici
          </Link>
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-w-0">
          <h2 className="mb-3 text-ink-2">Classement</h2>
          {standings.length === 0 ? (
            <div className="rounded-2xl bg-card p-6 text-ink-2 hairline">
              Personne n'a encore posé de record ici
            </div>
          ) : (
            <ol className="overflow-hidden rounded-2xl bg-card hairline">
              {standings.map((s, i) => {
                const gap = i === 0 ? null : advantage(activity.type, s.best.value, standings[0].best.value);
                return (
                  <li
                    key={s.player.id}
                    className={`grid grid-cols-[32px_4px_minmax(0,1fr)_auto_96px] items-center gap-4 px-5 ${
                      i === 0 ? "h-16 bg-raised" : "h-12 border-t border-line"
                    }`}
                  >
                    <span className="num text-ink-3">{i + 1}</span>
                    <span className={`w-1 rounded-full ${i === 0 ? "h-8" : "h-5"}`} style={{ background: s.player.color }} />
                    <span className={`truncate ${i === 0 ? "text-[16px] font-medium" : ""}`}>{s.player.name}</span>
                    <span className={`num text-right ${i === 0 ? "text-[22px] font-medium" : "text-[15px]"}`}>
                      {formatWithUnit(activity.type, s.best.value)}
                    </span>
                    <span className="num text-right text-[13px] text-ink-2">
                      {gap === null ? (heldSince ? `${daysBetween(heldSince, today)} j en tête` : "") : formatGap(activity.type, gap)}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          {standings[0] && (
            <p className="mt-3 text-[13px] text-ink-3">
              Record posé le {formatDate(standings[0].best.achievedOn)}
            </p>
          )}
        </section>

        <ZoneMiniMap activity={activity} color={standings[0]?.player.color ?? null} canPlace={Boolean(me)} />
      </div>

      <section className="mt-12">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-[18px] font-medium">Évolution</h2>
          <p className="text-[13px] text-ink-3">
            {cfg.higherIsBetter ? "Chaque marche est un nouveau record perso" : "Plus le temps est court, plus la ligne monte"}
          </p>
        </div>
        <div className="rounded-2xl bg-card px-2 pt-4 pb-2 hairline">
          <EvolutionChart type={activity.type} series={series} today={today} />
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-[18px] font-medium">Historique</h2>
        <RunHistory
          type={activity.type}
          meId={me?.id ?? null}
          items={feed.map((f) => ({
            id: f.record.id,
            date: f.record.achievedOn,
            value: f.record.value,
            youtubeUrl: f.record.youtubeUrl,
            proofUrl: f.record.proofUrl,
            player: f.player,
            tookFrom: f.tookFrom?.name ?? null,
            previous: f.previous?.value ?? null,
          }))}
        />
      </section>
    </div>
  );
}
