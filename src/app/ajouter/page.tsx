import Link from "next/link";
import { redirect } from "next/navigation";
import { RecordForm, type Choice } from "@/components/record-form";
import { currentPlayer } from "@/lib/auth";
import { buildViews, loadAll } from "@/lib/data";
import { todayParis } from "@/lib/week";

export const metadata = { title: "Nouveau record" };
export const dynamic = "force-dynamic";

export default async function AddPage({ searchParams }: { searchParams: Promise<{ zone?: string }> }) {
  const me = await currentPlayer();
  const { zone } = await searchParams;
  if (!me) redirect(`/connexion?next=${encodeURIComponent(`/ajouter${zone ? `?zone=${zone}` : ""}`)}`);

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
    <div className="enter mx-auto max-w-[640px] pt-10">
      <h1 className="text-[28px] leading-[1.15] font-medium">Nouveau record</h1>
      <p className="mt-2 text-ink-2">
        Dépose la capture du classement : la zone et les scores de chacun sont lus automatiquement, tu n'as plus qu'à
        vérifier.{" "}
        <Link href="/ajouter/lot" className="text-ink underline-offset-4 hover:underline">
          Plusieurs captures à importer ?
        </Link>
      </p>
      <RecordForm
        choices={choices}
        players={players}
        bests={bests}
        meId={me.id}
        initialSlug={zone ?? null}
        today={todayParis()}
      />
    </div>
  );
}
