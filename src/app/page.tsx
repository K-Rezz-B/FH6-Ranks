import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ChaseList } from "@/components/chase-list";
import { RecentFeed } from "@/components/recent-feed";
import { WeeklyChallenge } from "@/components/weekly-challenge";
import { currentPlayer } from "@/lib/auth";
import { CHALLENGE_START, computeChallenge } from "@/lib/challenge";
import { buildFeed, buildViews, loadAll } from "@/lib/data";
import { zonesToRetake } from "@/lib/priorities";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [{ activities, players, records }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const views = buildViews(activities, players, records);
  const challenge = computeChallenge(views, records, players);
  const prev = computeChallenge(views, records, players, -1);
  const lastWeek = prev && prev.week.start >= CHALLENGE_START ? prev : null;
  const feed = buildFeed(activities, players, records).slice(0, 6);
  const chase = me ? zonesToRetake(views, me.id) : [];

  // Palmarès : vainqueur de chaque semaine terminée depuis le lancement du défi
  const wins = new Map(players.map((p) => [p.id, 0]));
  for (let off = -1; off > -104; off--) {
    const c = computeChallenge(views, records, players, off);
    if (!c || c.week.start < CHALLENGE_START) break;
    const w = c.ranking[0];
    if (w?.best) wins.set(w.player.id, (wins.get(w.player.id) ?? 0) + 1);
  }

  return (
    <div className="enter flex flex-col gap-12 pt-8">
      {challenge ? (
        <WeeklyChallenge
          challenge={challenge}
          lastWeek={lastWeek}
          wins={players.map((p) => ({ player: p, count: wins.get(p.id) ?? 0 }))}
          loggedIn={Boolean(me)}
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
