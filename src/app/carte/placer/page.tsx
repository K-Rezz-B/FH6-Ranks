import { redirect } from "next/navigation";
import { Placer } from "@/components/placer";
import { currentPlayer } from "@/lib/auth";
import { loadAll } from "@/lib/data";

export const metadata = { title: "Placer les zones" };
export const dynamic = "force-dynamic";

export default async function PlacePage({ searchParams }: { searchParams: Promise<{ zone?: string }> }) {
  const { zone } = await searchParams;
  if (!(await currentPlayer())) redirect("/connexion?next=/carte/placer");
  const { activities } = await loadAll();
  return (
    <div className="enter pt-8">
      <h1 className="text-[28px] leading-[1.15] font-medium">Placer les zones</h1>
      <p className="mt-2 text-ink-2">
        Les cercles en pointillés sont les icônes du jeu repérées sur la carte. Choisis une activité dans la liste, puis clique sur le cercle qui lui correspond.
      </p>
      <Placer activities={activities} initialSlug={zone ?? null} />
    </div>
  );
}
