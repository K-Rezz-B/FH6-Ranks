import Link from "next/link";
import { Plus } from "lucide-react";
import { currentPlayer } from "@/lib/auth";
import { loadAll } from "@/lib/data";
import { avatarUrl } from "@/lib/discord";
import { Crown } from "./crown";
import { NavLink } from "./nav-link";

export async function Header() {
  const me = await currentPlayer().catch(() => null);
  const streak = me ? (await loadAll()).players.find((p) => p.id === me.id)?.championStreak : undefined;
  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-page/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1520px] items-center gap-6 px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2 text-[16px] font-medium">
          <Mark />
          FH6 Ranks
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          <NavLink href="/">Défi</NavLink>
          <NavLink href="/zones">Zones</NavLink>
          <NavLink href="/joueurs">Joueurs</NavLink>
          {me && <NavLink href="/carte/placer">Placer les zones</NavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          {me ? (
            <>
              <Link
                href="/profil"
                className="flex items-center gap-2 text-ink-2 transition-colors hover:text-ink"
              >
                {avatarUrl(me.discordId, me.discordAvatar) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl(me.discordId, me.discordAvatar)!} alt="" className="size-6 rounded-full" style={{ boxShadow: `0 0 0 2px ${me.color}` }} />
                ) : (
                  <span className="size-2.5 rounded-full" style={{ background: me.color }} />
                )}
                {me.name}
                <Crown player={{ championStreak: streak }} />
              </Link>
              <Link
                href="/ajouter"
                className="press flex h-9 items-center gap-2 rounded-lg bg-ink px-4 font-medium text-ground hover:bg-white"
              >
                <Plus size={16} strokeWidth={1.75} />
                <span className="hidden sm:inline">Nouveau record</span>
              </Link>
            </>
          ) : (
            <Link href="/connexion" className="text-ink-2 transition-colors hover:text-ink">
              Connexion
            </Link>
          )}
        </div>
      </div>
      <nav className="flex h-11 items-center gap-1 overflow-x-auto border-t border-line px-4 sm:hidden">
        <NavLink href="/">Défi</NavLink>
        <NavLink href="/zones">Zones</NavLink>
        <NavLink href="/joueurs">Joueurs</NavLink>
        {me && <NavLink href="/carte/placer">Placer</NavLink>}
      </nav>
    </header>
  );
}

/** Une épingle de col, trois traits comme un virage en lacets */
function Mark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden>
      <path
        d="M4 17V9.5a3 3 0 0 1 6 0v1a3 3 0 0 0 6 0V3"
        stroke="var(--color-sodium)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
