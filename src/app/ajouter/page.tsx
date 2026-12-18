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
  const choices: Choice[] = buildViews(activities, players, records).map((v) => ({
    id: v.id,
    slug: v.slug,
    type: v.type,
    name: v.nameFr,
    region: v.region,
    leader: v.standings[0] ? { name: v.standings[0].player.name, value: v.standings[0].best.value } : null,
    mine: v.standings.find((s) => s.player.id === me.id)?.best.value ?? null,
  }));

  return (
    <div className="enter mx-auto max-w-[640px] pt-10">
      <h1 className="text-[28px] leading-[1.15] font-medium">Nouveau record</h1>
      <p className="mt-2 text-ink-2">Ton score, la date et, si tu les as, la vidéo et la capture du classement</p>
      <RecordForm choices={choices} initialSlug={zone ?? null} today={todayParis()} />
    </div>
  );
}
