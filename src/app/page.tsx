import { Board } from "@/components/board";
import { RecentFeed } from "@/components/recent-feed";
import { WeeklyZone } from "@/components/weekly-zone";
import { currentPlayer } from "@/lib/auth";
import { buildFeed, buildViews, loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [{ activities, players, records }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const views = buildViews(activities, players, records);
  const feed = buildFeed(activities, players, records).slice(0, 8);

  return (
    <div className="enter pt-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[28px] leading-[1.15] font-medium">Records au Japon</h1>
        <p className="text-ink-2">
          {players.length} pilotes · <span className="num">{records.length}</span> records posés
        </p>
      </div>
      <Board
        views={views}
        meId={me?.id ?? null}
        aside={
          <>
            <WeeklyZone views={views} records={records} players={players} />
            <RecentFeed items={feed} />
          </>
        }
      />
    </div>
  );
}
