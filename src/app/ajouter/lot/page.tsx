import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BulkImport } from "@/components/bulk-import";
import type { Choice } from "@/components/record-form";
import { currentPlayer } from "@/lib/auth";
import { buildViews, loadAll } from "@/lib/data";
import { todayParis } from "@/lib/week";

export const metadata = { title: "Import de captures" };
export const dynamic = "force-dynamic";

export default async function BulkPage() {
  const me = await currentPlayer();
  if (!me) redirect(`/connexion?next=${encodeURIComponent("/ajouter/lot")}`);

  const { activities, players, records } = await loadAll();
  const views = buildViews(activities, players, records);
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
    <div className="enter mx-auto max-w-[880px] pt-8">
      <Link href="/ajouter" className="inline-flex h-8 items-center gap-2 text-ink-2 transition-colors hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.5} />
        Une seule capture
      </Link>
      <h1 className="mt-4 text-[28px] leading-[1.15] font-medium">Import de captures</h1>
      <p className="mt-2 text-ink-2">
        Dépose autant de captures de classement que tu veux. Chacune est lue, tu vérifies, puis tout s'enregistre d'un coup,
        dans l'ordre des dates.
      </p>
      <BulkImport choices={choices} players={players} bests={bests} today={todayParis()} />
    </div>
  );
}
