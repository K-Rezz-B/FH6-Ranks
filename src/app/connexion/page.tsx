import { isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { DiscordButton } from "@/components/discord-button";
import { LoginForm } from "@/components/login-form";
import { currentPlayer } from "@/lib/auth";

export const metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  inconnu: "Ce compte Discord n'est lié à aucun pilote. Demande un lien d'invitation à un pote déjà inscrit.",
  invitation: "Ce lien d'invitation a déjà servi ou a expiré. Demande-en un nouveau.",
  session: "La connexion a été interrompue, réessaie.",
  discord: "Discord n'a pas répondu comme prévu, réessaie.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string }> }) {
  const { next, erreur } = await searchParams;
  if (await currentPlayer()) redirect(next ?? "/");

  // Pilotes qui n'ont pas encore lié Discord : ils peuvent encore utiliser leur code
  const unlinked = await db()
    .select({ id: schema.players.id, name: schema.players.name, color: schema.players.color })
    .from(schema.players)
    .where(isNull(schema.players.discordId));

  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <div className="enter mx-auto max-w-[400px] pt-16">
      <h1 className="text-[28px] leading-[1.15] font-medium">Connexion</h1>
      <p className="mt-2 text-ink-2">Pour poser tes records. Tout le monde peut regarder sans compte.</p>

      <div className="mt-8">
        <DiscordButton href={`/api/auth/discord?intent=login&next=${encodeURIComponent(safeNext)}`}>
          Se connecter avec Discord
        </DiscordButton>
        {erreur && ERRORS[erreur] && <p className="mt-3 text-bad">{ERRORS[erreur]}</p>}
      </div>

      {unlinked.length > 0 && (
        <details className="mt-10 border-t border-line pt-6">
          <summary className="cursor-pointer text-ink-2 hover:text-ink">Pas encore lié à Discord ? Utilise ton code</summary>
          <p className="mt-3 text-[13px] text-ink-3">
            Une fois connecté, lie ton compte Discord depuis ton profil : le code sera désactivé.
          </p>
          <LoginForm players={unlinked} next={safeNext} />
        </details>
      )}
    </div>
  );
}
