import { notFound } from "next/navigation";
import { DigestModal } from "@/components/digest-modal";
import { loadAll } from "@/lib/data";
import { computeDigest } from "@/lib/digest";

export const dynamic = "force-dynamic";

/** Aperçu de « Depuis ta dernière visite », disponible uniquement en développement local */
export default async function RecapTestPage({
  searchParams,
}: {
  searchParams: Promise<{ pilote?: string; depuis?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { pilote, depuis } = await searchParams;
  const data = await loadAll();
  const meId = Number(pilote ?? data.players[0]?.id);
  const since = new Date(depuis ?? Date.now() - 2 * 86400000);
  return <DigestModal digest={computeDigest(data, meId, since)} firstTime={false} />;
}
