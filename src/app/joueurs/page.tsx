import Link from "next/link";
import { Crown } from "@/components/crown";
import { InviteLink } from "@/components/profile-form";
import { Value } from "@/components/value";
import { ACTIVITY_TYPES, TYPE_ORDER, formatGap } from "@/lib/activities";
import { currentPlayer } from "@/lib/auth";
import { buildViews, loadAll } from "@/lib/data";
import { formatDate, formatShortDate } from "@/lib/week";

export const metadata = { title: "Joueurs" };
export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const [{ activities, players, records, weekCars, palmares }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const views = buildViews(activities, players, records);

  const rows = players.map((p) => {
    const mine = records.filter((r) => r.playerId === p.id);
    const led = TYPE_ORDER.map((t) => ({
      t,
      n: views.filter((v) => v.type === t && v.standings[0]?.player.id === p.id).length,
      total: views.filter((v) => v.type === t).length,
    }));
    return { p, runs: mine.length, last: mine.at(-1)?.achievedOn ?? null, led, wins: palmares.wins.get(p.id) ?? 0, streak: palmares.bestStreak.get(p.id) ?? 0 };
  }).sort((a, b) => b.wins - a.wins);

  return (
    <div className="enter pt-10">
      <h1 className="text-[28px] leading-[1.15] font-medium">Joueurs</h1>
      <p className="mt-2 text-ink-2">Zones tenues par chacun, par type d'activité</p>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left">
          <thead className="text-[12px] text-ink-3">
            <tr>
              <th className="h-8 pr-4 font-normal">Pilote</th>
              <th className="h-8 pr-4 text-right font-normal">Défis gagnés</th>
              {TYPE_ORDER.map((t) => (
                <th key={t} className="h-8 pr-4 text-right font-normal">
                  {ACTIVITY_TYPES[t].plural}
                </th>
              ))}
              <th className="h-8 pr-4 text-right font-normal">Runs</th>
              <th className="h-8 text-right font-normal">Dernier run</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, runs, last, led, wins, streak }) => (
              <tr key={p.id}>
                <td className="h-12 border-t border-line pr-4">
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-[3px] rounded-full" style={{ background: p.color }} />
                    {p.name}
                    <Crown player={p} />
                  </span>
                </td>
                <td className="num border-t border-line pr-4 text-right">
                  {wins}
                  {streak > 1 && <span className="text-[12px] text-ink-3"> · série de {streak}</span>}
                </td>
                {led.map(({ t, n, total }) => (
                  <td key={t} className="num border-t border-line pr-4 text-right">
                    {n}
                    <span className="text-ink-3"> / {total}</span>
                  </td>
                ))}
                <td className="num border-t border-line pr-4 text-right text-ink-2">{runs}</td>
                <td className="num border-t border-line text-right text-[13px] text-ink-3">{last ? formatDate(last) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section id="palmares" className="mt-12 scroll-mt-24">
        <h2 className="text-[18px] font-medium">Palmarès du défi</h2>
        <p className="mt-1 text-ink-2">Le vainqueur de chaque semaine porte la couronne la semaine suivante et impose la voiture du défi.</p>
        {palmares.weeks.length === 0 ? (
          <p className="mt-6 text-ink-3">La première semaine n'est pas encore terminée.</p>
        ) : (
          <ol className="mt-6 flex flex-col">
            {palmares.weeks.map((w) => {
              const { challenge: c, winner } = w;
              const second = c.ranking[1]?.best ? c.ranking[1] : null;
              const car = weekCars.find((x) => x.weekStart === c.week.start);
              return (
                <li
                  key={c.week.start}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 border-t border-line py-4 sm:grid-cols-[128px_minmax(0,1.2fr)_minmax(0,1fr)_auto]"
                >
                  <span className="text-[13px] text-ink-3 tabular-nums max-sm:col-span-2">
                    {formatShortDate(c.week.start)} → {formatShortDate(c.week.end)}
                  </span>
                  <span className="min-w-0">
                    <Link href={`/zones/${c.zone.slug}`} className="block truncate hover:underline hover:underline-offset-4">
                      {c.zone.nameFr}
                    </Link>
                    <span className="block truncate text-[13px] text-ink-3">{car ? `Voiture imposée : ${car.car}` : "Voiture libre"}</span>
                  </span>
                  {winner?.best ? (
                    <>
                      <span className="flex min-w-0 items-center gap-2 max-sm:order-4">
                        <span className="h-4 w-[3px] shrink-0 rounded-full" style={{ background: winner.player.color }} />
                        <span className="truncate">{winner.player.name}</span>
                        {w.streak > 1 && <span className="shrink-0 text-[12px] text-sodium">{w.streak}e de suite</span>}
                      </span>
                      <span className="text-right">
                        <Value type={c.zone.type} value={winner.best.value} />
                        {second && w.gap !== null && (
                          <span className="block text-[12px] text-ink-3 tabular-nums">
                            {formatGap(c.zone.type, w.gap)} sur {second.player.name}
                          </span>
                        )}
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-3 sm:col-span-2">Personne n'a roulé</span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {me && (
        <section className="mt-12 max-w-[480px] border-t border-line pt-8">
          <h2 className="mb-1 text-[18px] font-medium">Inviter un pilote</h2>
          <p className="mb-6 text-ink-2">Un pote vous rejoint ? Envoie-lui un lien : il se connecte avec Discord et son compte est créé.</p>
          <InviteLink />
        </section>
      )}
    </div>
  );
}
