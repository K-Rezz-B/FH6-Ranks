import { notFound } from "next/navigation";
import { WeeklyChallenge } from "@/components/weekly-challenge";
import { computeChallenge, perkLocked, zoneCandidates } from "@/lib/challenge";
import { buildViews, loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

/** Aperçu du défi vu par le champion (choix du privilège), disponible uniquement en développement local */
export default async function PerkTestPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const { activities, players, records, perks, palmares } = await loadAll();
  const views = buildViews(activities, players, records);
  const challenge = computeChallenge(views, records, players, 0, perks);
  if (!challenge || !palmares.champion) return <p className="pt-10 text-ink-2">Pas de champion cette semaine</p>;
  const zones = zoneCandidates(views, challenge, palmares.weeks[0]?.challenge.zone.id ?? null);
  const perk = challenge.perk;
  return (
    <div className="pt-8">
      <WeeklyChallenge
        challenge={challenge}
        palmares={palmares}
        players={players}
        perk={perk ? { kind: perk.kind, car: perk.car, tuneCode: perk.tuneCode, zoneName: perk.kind === "zone" ? challenge.zone.nameFr : null } : null}
        locked={perkLocked(challenge, records)}
        zones={zones.map((z) => ({ id: z.id, name: z.nameFr, region: z.region, drawn: z.id === challenge.drawn.id }))}
        meId={palmares.champion.player.id}
      />
    </div>
  );
}
