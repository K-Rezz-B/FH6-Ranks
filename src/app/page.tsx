import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ChaseList } from "@/components/chase-list";
import { RecentFeed } from "@/components/recent-feed";
import { WeeklyChallenge } from "@/components/weekly-challenge";
import { currentPlayer } from "@/lib/auth";
import { computeChallenge, perkLocked, zoneCandidates } from "@/lib/challenge";
import { buildFeed, buildViews, loadAll } from "@/lib/data";
import { zonesToRetake } from "@/lib/priorities";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [{ activities, players, records, perks, palmares }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const views = buildViews(activities, players, records);
  const challenge = computeChallenge(views, records, players, 0, perks);
  const perk = challenge?.perk ?? null;
  const isChampion = Boolean(me && palmares.champion?.player.id === me.id);
  const zones = challenge && isChampion ? zoneCandidates(views, challenge, palmares.weeks[0]?.challenge.zone.id ?? null) : [];
  const feed = buildFeed(activities, players, records).slice(0, 6);
  const chase = me ? zonesToRetake(views, me.id) : [];

  return (
    <div className="enter flex flex-col gap-12 pt-8">
      {challenge ? (
        <WeeklyChallenge
          challenge={challenge}
          palmares={palmares}
          players={players}
          perk={perk ? { kind: perk.kind, car: perk.car, tuneCode: perk.tuneCode, zoneName: perk.kind === "zone" ? challenge.zone.nameFr : null } : null}
          locked={perkLocked(challenge, records)}
          zones={zones.map((z) => ({ id: z.id, name: z.nameFr, region: z.region, drawn: z.id === challenge.drawn.id }))}
          meId={me?.id ?? null}
        />
      ) : (
        <p className="text-ink-2">Aucune zone de drift en base</p>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {me ? (
          <ChaseList items={chase.slice(0, 6)} total={chase.length} />
        ) : (
          <section>
            <h2 className="mb-2 text-ink-2">Toutes les zones</h2>
          <Link
            href="/zones"
            className="group flex items-center justify-between rounded-2xl bg-card px-5 py-4 hairline transition-colors hover:bg-raised"
          >
            <span>
              <span className="block text-ink">La carte et le tableau complet</span>
              <span className="text-[13px] text-ink-3">Les {activities.length} PR Stunts, qui mène sur chacun</span>
            </span>
            <ArrowRight size={16} strokeWidth={1.5} className="text-ink-2 transition-transform group-hover:translate-x-0.5" />
          </Link>
          </section>
        )}
        <div className="flex flex-col gap-6">
          <RecentFeed items={feed} />
          {me && (
            <section>
              <h2 className="mb-2 text-ink-2">Toutes les zones</h2>
              <Link
                href="/zones"
                className="group flex items-center justify-between rounded-2xl bg-card px-5 py-4 hairline transition-colors hover:bg-raised"
              >
                <span>
                  <span className="block text-ink">La carte et le tableau complet</span>
                  <span className="text-[13px] text-ink-3">Les {activities.length} PR Stunts, qui mène sur chacun</span>
                </span>
                <ArrowRight size={16} strokeWidth={1.5} className="text-ink-2 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
