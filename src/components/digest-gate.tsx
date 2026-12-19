import { currentPlayer } from "@/lib/auth";
import { loadAll } from "@/lib/data";
import { computeDigest, shouldShowDigest } from "@/lib/digest";
import { DigestModal } from "./digest-modal";

const WEEK = 7 * 86400000;

/** Ouvre « Depuis ta dernière visite » quand c'est le moment, pour le pilote connecté */
export async function DigestGate() {
  const me = await currentPlayer().catch(() => null);
  if (!me) return null;
  const since = me.lastSeenAt ?? new Date(Date.now() - WEEK);
  const digest = computeDigest(await loadAll(), me.id, since);
  if (!shouldShowDigest(digest, me.lastSeenAt)) return null;
  return <DigestModal digest={digest} firstTime={!me.lastSeenAt} />;
}
