import { Board } from "@/components/board";
import { RecentFeed } from "@/components/recent-feed";
import { currentPlayer } from "@/lib/auth";
import { buildFeed, buildViews, loadAll } from "@/lib/data";

export const metadata = { title: "Zones" };
export const dynamic = "force-dynamic";

export default async function ZonesPage({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const { statut } = await searchParams;
  const [{ activities, players, records }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const views = buildViews(activities, players, records);
  const feed = buildFeed(activities, players, records).slice(0, 10);

  return (
    <div className="enter pt-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[28px] leading-[1.15] font-medium">Toutes les zones</h1>
        <p className="text-ink-2">
          {players.length} pilotes · <span className="tabular-nums">{records.length}</span> runs enregistrés
        </p>
      </div>
      <Board
        views={views}
        meId={me?.id ?? null}
        initialStatus={statut === "a-reprendre" ? "chase" : "all"}
        aside={<RecentFeed items={feed} />}
      />
    </div>
  );
}
