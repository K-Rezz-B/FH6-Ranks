import { redirect } from "next/navigation";
import { logout } from "@/app/actions";
import { ProfileForm } from "@/components/profile-form";
import { currentPlayer } from "@/lib/auth";
import { loadAll } from "@/lib/data";

export const metadata = { title: "Profil" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const me = await currentPlayer();
  if (!me) redirect("/connexion?next=/profil");
  const { players } = await loadAll();
  const taken = players.filter((p) => p.id !== me.id).map((p) => ({ color: p.color, by: p.name }));

  return (
    <div className="enter mx-auto max-w-[480px] pt-10">
      <h1 className="text-[28px] leading-[1.15] font-medium">{me.name}</h1>
      <p className="mt-2 text-ink-2">Ta couleur sur la carte, les courbes et les classements</p>
      <ProfileForm color={me.color} taken={taken} />
      <form action={logout} className="mt-10 border-t border-line pt-6">
        <button className="text-ink-2 transition-colors hover:text-ink">Se déconnecter</button>
      </form>
    </div>
  );
}
