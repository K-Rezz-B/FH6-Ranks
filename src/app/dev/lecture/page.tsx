import { notFound } from "next/navigation";
import { ReaderTest } from "@/components/reader-test";
import { loadAll } from "@/lib/data";

export const dynamic = "force-dynamic";

/** Page de test de la lecture des captures, disponible uniquement en développement local */
export default async function ReaderTestPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const { activities, players } = await loadAll();
  return (
    <ReaderTest
      activities={activities.map((a) => ({ id: a.id, type: a.type, name: a.nameFr }))}
      players={players.map((p) => ({ id: p.id, name: p.name }))}
    />
  );
}
