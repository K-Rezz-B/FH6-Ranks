import { notFound } from "next/navigation";
import { BulkImport } from "@/components/bulk-import";
import { ChaseList } from "@/components/chase-list";
import type { Choice } from "@/components/record-form";
import { buildViews, loadAll } from "@/lib/data";
import { zonesToRetake } from "@/lib/priorities";
import { todayParis } from "@/lib/week";

export const dynamic = "force-dynamic";

/** Page de test de l'import en lot et de « À reprendre », disponible uniquement en développement local */
export default async function BulkTestPage({ searchParams }: { searchParams: Promise<{ pilote?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { pilote } = await searchParams;
  const { activities, players, records } = await loadAll();
  const views = buildViews(activities, players, records);
  const meId = Number(pilote ?? players[0]?.id);
  const chase = zonesToRetake(views, meId);
  const choices: Choice[] = views.map((v) => ({
    id: v.id,
    slug: v.slug,
    type: v.type,
    name: v.nameFr,
    region: v.region,
    leader: v.standings[0] ? { name: v.standings[0].player.name, value: v.standings[0].best.value } : null,
  }));
  const bests: Record<number, Record<number, number>> = {};
  for (const v of views) bests[v.id] = Object.fromEntries(v.standings.map((s) => [s.player.id, s.best.value]));
  return (
    <div className="mx-auto max-w-[880px] pt-8">
      <ChaseList items={chase.slice(0, 6)} total={chase.length} />
      <BulkImport choices={choices} players={players} bests={bests} today={todayParis()} />
    </div>
  );
}
