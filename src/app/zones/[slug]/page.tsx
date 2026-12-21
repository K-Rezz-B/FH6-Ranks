import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus } from "lucide-react";
import { EvolutionChart } from "@/components/evolution-chart";
import { RunHistory } from "@/components/run-history";
import { RenameActivity } from "@/components/rename-activity";
import { Value } from "@/components/value";
import { ZoneMiniMap } from "@/components/zone-mini-map";
import { ACTIVITY_TYPES, advantage, formatGap } from "@/lib/activities";
import { currentPlayer } from "@/lib/auth";
import { buildFeed, computeStandings, leaderSince, loadAll } from "@/lib/data";
import { daysBetween, formatDate, todayParis } from "@/lib/week";
import { Crown } from "@/components/crown";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { activities } = await loadAll();
  const a = activities.find((x) => x.slug === slug);
  return { title: a?.nameFr ?? "Zone" };
}

export default async function ZonePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ajoutes?: string; ignores?: string }>;
}) {
  const { slug } = await params;
  const { ajoutes, ignores } = await searchParams;
  const added = Number(ajoutes ?? NaN);
  const skipped = Number(ignores ?? 0);
  const [{ activities, players, records }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const activity = activities.find((a) => a.slug === slug);
  if (!activity) notFound();

  const playersById = new Map(players.map((p) => [p.id, p]));
  const own = records.filter((r) => r.activityId === activity.id);
  const standings = computeStandings(activity, own, playersById);
  const feed = buildFeed([activity], players, own);
  const today = todayParis();
  const cfg = ACTIVITY_TYPES[activity.type];
  const heldSince = leaderSince(activity.type, own);

  const takes = feed.filter((f) => f.tookFrom);
  const biggest = takes.reduce<(typeof takes)[number] | null>(
    (b, f) => (!b || (f.leadGap ?? 0) > (b.leadGap ?? 0) ? f : b),
    null,
  );
  const chartPlayers = players.filter((p) => own.some((r) => r.playerId === p.id));

  return (
    <div className="enter pt-6">
      <Link href="/zones" className="inline-flex h-8 items-center gap-2 text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Zones
      </Link>

      {Number.isFinite(added) && (
        <p className="mt-4 rounded-xl bg-card px-4 py-3 hairline">
          {added === 0 ? "Aucun nouveau score : tout était déjà enregistré" : `${added} score${added > 1 ? "s" : ""} ajouté${added > 1 ? "s" : ""}`}
          {added > 0 && skipped > 0 && <span className="text-ink-3"> · {skipped} déjà en base</span>}
        </p>
      )}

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

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section>
            <h2 className="mb-3 text-ink-2">Classement</h2>
            {standings.length === 0 ? (
              <div className="rounded-2xl bg-card p-6 text-ink-2 hairline">Personne n'a encore posé de record ici</div>
            ) : (
              <ol className="overflow-hidden rounded-2xl bg-card hairline">
                {standings.map((s, i) => {
                  const gap = i === 0 ? null : advantage(activity.type, s.best.value, standings[0].best.value);
                  return (
                    <li
                      key={s.player.id}
                      className={`grid grid-cols-[24px_4px_minmax(0,1fr)_auto_112px] items-center gap-4 px-5 ${
                        i === 0 ? "h-16 bg-raised" : "h-12 border-t border-line"
                      }`}
                    >
                      <span className="text-ink-3 tabular-nums">{i + 1}</span>
                      <span className={`w-1 rounded-full ${i === 0 ? "h-8" : "h-5"}`} style={{ background: s.player.color }} />
                      <span className={`flex min-w-0 items-center gap-2 ${i === 0 ? "text-[16px] font-medium" : ""}`}>
                        <span className="truncate">{s.player.name}</span>
                        <Crown player={s.player} />
                      </span>
                      <Value
                        type={activity.type}
                        value={s.best.value}
                        className={`text-right ${i === 0 ? "text-[22px] font-medium" : "text-[15px]"}`}
                      />
                      <span className="text-right text-[13px] text-ink-2 tabular-nums">
                        {gap === null
                          ? heldSince
                            ? `en tête depuis ${daysBetween(heldSince, today)} j`
                            : ""
                          : formatGap(activity.type, gap)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-ink-2">Évolution</h2>
            <div className="rounded-2xl bg-card pt-3 pb-2 hairline">
              <EvolutionChart
                type={activity.type}
                players={chartPlayers}
                runs={own.map((r) => ({ id: r.id, playerId: r.playerId, date: r.achievedOn, value: r.value }))}
                today={today}
              />
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <ZoneMiniMap activity={activity} color={standings[0]?.player.color ?? null} canPlace={Boolean(me)} />
          {own.length > 0 && (
            <section>
              <h2 className="mb-3 text-ink-2">En bref</h2>
              <dl className="overflow-hidden rounded-2xl bg-card hairline">
                <Stat label="Record actuel posé le">{standings[0] ? formatDate(standings[0].best.achievedOn) : "—"}</Stat>
                <Stat label="Changements de tête">{takes.length}</Stat>
                {biggest && biggest.leadGap !== null && (
                  <Stat label="Plus grosse reprise">
                    <span className="flex items-center justify-end gap-2">
                      <span className="size-2 rounded-full" style={{ background: biggest.player.color }} />
                      {formatGap(activity.type, biggest.leadGap)}
                    </span>
                  </Stat>
                )}
                <Stat label="Runs enregistrés">{own.length}</Stat>
              </dl>
            </section>
          )}
        </aside>
      </div>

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
            leadGap: f.leadGap,
            previous: f.previous?.value ?? null,
          }))}
        />
      </section>
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex h-11 items-center justify-between gap-4 border-t border-line px-5 first:border-t-0">
      <dt className="text-ink-2">{label}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}
