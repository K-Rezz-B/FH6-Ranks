import { notFound } from "next/navigation";
import { DigestModal } from "@/components/digest-modal";
import { loadAll } from "@/lib/data";
import { computeDigest } from "@/lib/digest";

export const dynamic = "force-dynamic";

/** Aperçu de « Depuis ta dernière visite », disponible uniquement en développement local */
export default async function RecapTestPage({
  searchParams,
}: {
  searchParams: Promise<{ pilote?: string; depuis?: string; premiere?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { pilote, depuis, premiere } = await searchParams;
  const data = await loadAll();
  const meId = Number(pilote ?? data.players[0]?.id);
  const firstTime = premiere !== undefined;
  const since = new Date(depuis ?? Date.now() - (firstTime ? 7 : 2) * 86400000);
  return <DigestModal digest={computeDigest(data, meId, since)} firstTime={firstTime} />;
}
