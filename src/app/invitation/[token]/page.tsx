import { and, eq, gt, isNull } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import { DiscordButton } from "@/components/discord-button";
import { hashInvite } from "@/lib/invites";

export const metadata = { title: "Invitation" };
export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite] = await db()
    .select({ by: schema.players.name, color: schema.players.color })
    .from(schema.invites)
    .innerJoin(schema.players, eq(schema.players.id, schema.invites.createdBy))
    .where(
      and(
        eq(schema.invites.tokenHash, hashInvite(token)),
        isNull(schema.invites.usedAt),
        gt(schema.invites.expiresAt, new Date()),
      ),
    );

  if (!invite)
    return (
      <div className="enter mx-auto max-w-[440px] pt-16">
        <h1 className="text-[28px] leading-[1.15] font-medium">Lien expiré</h1>
        <p className="mt-2 text-ink-2">
          Cette invitation a déjà servi ou n'est plus valable. Demande un nouveau lien à celui qui te l'a envoyée.
        </p>
        <Link href="/" className="mt-6 inline-block text-ink underline-offset-4 hover:underline">
          Voir le défi de la semaine
        </Link>
      </div>
    );

  return (
    <div className="enter mx-auto max-w-[440px] pt-16">
      <p className="flex items-center gap-2 text-ink-2">
        <span className="size-2.5 rounded-full" style={{ background: invite.color }} />
        {invite.by} t'invite
      </p>
      <h1 className="mt-2 text-[32px] leading-[1.15] font-medium">Rejoins FH6 Ranks</h1>
      <p className="mt-3 text-ink-2">
        Vos records sur les PR Stunts de Forza Horizon 6, zone par zone, et un défi de drift chaque semaine. Ton compte est
        créé avec ton profil Discord, tu choisiras ton pseudo et ta couleur juste après.
      </p>
      <div className="mt-8">
        <DiscordButton href={`/api/auth/discord?intent=invite&token=${encodeURIComponent(token)}`}>
          Rejoindre avec Discord
        </DiscordButton>
      </div>
    </div>
  );
}
