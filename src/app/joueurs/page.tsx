import { NewPlayerForm } from "@/components/profile-form";
import { ACTIVITY_TYPES, TYPE_ORDER } from "@/lib/activities";
import { currentPlayer } from "@/lib/auth";
import { buildViews, loadAll } from "@/lib/data";
import { formatDate } from "@/lib/week";

export const metadata = { title: "Joueurs" };
export const dynamic = "force-dynamic";

export default async function PlayersPage() {
  const [{ activities, players, records }, me] = await Promise.all([loadAll(), currentPlayer()]);
  const views = buildViews(activities, players, records);

  const rows = players.map((p) => {
    const mine = records.filter((r) => r.playerId === p.id);
    const led = TYPE_ORDER.map((t) => ({
      t,
      n: views.filter((v) => v.type === t && v.standings[0]?.player.id === p.id).length,
      total: views.filter((v) => v.type === t).length,
    }));
    return { p, runs: mine.length, last: mine.at(-1)?.achievedOn ?? null, led };
  });

  return (
    <div className="enter pt-10">
      <h1 className="text-[28px] leading-[1.15] font-medium">Joueurs</h1>
      <p className="mt-2 text-ink-2">Zones tenues par chacun, par type d'activité</p>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-left">
          <thead className="text-[12px] text-ink-3">
            <tr>
              <th className="h-8 pr-4 font-normal">Pilote</th>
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
            {rows.map(({ p, runs, last, led }) => (
              <tr key={p.id}>
                <td className="h-12 border-t border-line pr-4">
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-[3px] rounded-full" style={{ background: p.color }} />
                    {p.name}
                  </span>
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

      {me && (
        <section className="mt-12 max-w-[480px] border-t border-line pt-8">
          <h2 className="mb-1 text-[18px] font-medium">Ajouter un pilote</h2>
          <p className="mb-6 text-ink-2">Un pote vous rejoint ? Crée-lui son accès.</p>
          <NewPlayerForm taken={players.map((p) => ({ color: p.color, by: p.name }))} />
        </section>
      )}
    </div>
  );
}
