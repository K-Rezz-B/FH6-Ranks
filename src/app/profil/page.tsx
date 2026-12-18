import { redirect } from "next/navigation";
import { logout } from "@/app/actions";
import { DiscordButton } from "@/components/discord-button";
import { ProfileForm } from "@/components/profile-form";
import { currentPlayer } from "@/lib/auth";
import { loadAll } from "@/lib/data";
import { avatarUrl } from "@/lib/discord";

export const metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "deja-lie": "Ce compte Discord est déjà lié à un autre pilote",
};

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ lie?: string; bienvenue?: string; erreur?: string }>;
}) {
  const me = await currentPlayer();
  if (!me) redirect("/connexion?next=/profil");
  const { lie, bienvenue, erreur } = await searchParams;
  const { players } = await loadAll();
  const taken = players.filter((p) => p.id !== me.id).map((p) => ({ color: p.color, by: p.name }));
  const avatar = avatarUrl(me.discordId, me.discordAvatar, 96);

  return (
    <div className="enter mx-auto max-w-[480px] pt-10">
      <div className="flex items-center gap-4">
        {avatar && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatar} alt="" className="size-12 rounded-full" style={{ boxShadow: `0 0 0 2px ${me.color}` }} />
        )}
        <div>
          <h1 className="text-[28px] leading-[1.15] font-medium">{me.name}</h1>
          <p className="mt-1 text-ink-2">Ton pseudo et ta couleur sur la carte, les classements et les courbes</p>
        </div>
      </div>

      {bienvenue && (
        <p className="mt-6 rounded-xl bg-card px-4 py-3 hairline">
          Bienvenue. Vérifie ton pseudo, qu'il colle à ton gamertag, et choisis ta couleur.
        </p>
      )}

      <div className="mt-8">
        <ProfileForm name={me.name} color={me.color} taken={taken} />
      </div>

      <section className="mt-10 border-t border-line pt-8">
        <h2 className="text-[18px] font-medium">Connexion</h2>
        {me.discordId ? (
          <p className="mt-2 text-ink-2">
            {lie ? "C'est fait : ton compte Discord est lié. " : "Ton compte Discord est lié. "}
            Tu te connectes avec le bouton Discord, ton ancien code ne sert plus.
          </p>
        ) : (
          <>
            <p className="mt-2 mb-4 text-ink-2">
              Lie ton compte Discord pour ne plus avoir besoin de ton code. Une fois lié, le code est désactivé.
            </p>
            <DiscordButton href="/api/auth/discord?intent=link">Lier mon compte Discord</DiscordButton>
          </>
        )}
        {erreur && ERRORS[erreur] && <p className="mt-3 text-bad">{ERRORS[erreur]}</p>}
      </section>

      <form action={logout} className="mt-10 border-t border-line pt-6">
        <button className="text-ink-2 transition-colors hover:text-ink">Se déconnecter</button>
      </form>
    </div>
  );
}
