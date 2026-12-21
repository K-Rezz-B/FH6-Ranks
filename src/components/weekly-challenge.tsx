import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { advantage, formatGap } from "@/lib/activities";
import type { Challenge, Palmares } from "@/lib/challenge";
import type { PublicPlayer } from "@/lib/data";
import { formatShortDate, parisEndOfDay } from "@/lib/week";
import { ChallengeMap } from "./challenge-map";
import { Countdown } from "./countdown";
import { Crown } from "./crown";
import { ChampionPerk, type PerkView, type ZoneChoice } from "./champion-perk";
import { Value } from "./value";

export function WeeklyChallenge({
  challenge,
  palmares,
  players,
  perk,
  locked,
  zones,
  meId,
}: {
  challenge: Challenge;
  palmares: Palmares;
  players: PublicPlayer[];
  perk: PerkView | null;
  locked: boolean;
  zones: ZoneChoice[];
  meId: number | null;
}) {
  const { zone, week, ranking } = challenge;
  const loggedIn = meId !== null;
  const leader = ranking[0]?.best ? ranking[0] : null;
  const allTime = zone.standings[0];
  const last = palmares.weeks[0] ?? null;
  const lastWinner = last?.winner ?? null;
  const champion = palmares.champion;
  const wins = players.map((p) => ({ player: p, count: palmares.wins.get(p.id) ?? 0 })).filter((w) => w.count > 0).sort((a, b) => b.count - a.count);

  return (
    <section className="overflow-hidden rounded-3xl bg-card hairline">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
        <div className="flex flex-col p-6 sm:p-10">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="text-sodium">
              Défi de la semaine
              <span className="ml-3 text-ink-3 tabular-nums">
                {formatShortDate(week.start)} → {formatShortDate(week.end)}
              </span>
            </p>
            <p className="text-ink-2">
              Fin dans <span className="text-ink">{<Countdown end={parisEndOfDay(week.end)} />}</span>
            </p>
          </div>

          <h1 className="mt-4 text-[40px] leading-[1.05] font-medium tracking-[-0.02em] sm:text-[56px] sm:tracking-[-0.03em]">
            {zone.nameFr}
          </h1>
          <p className="mt-3 max-w-[36rem] text-[16px] leading-6 text-ink-2">
            Zone de drift · {zone.region}. Le meilleur score posé avant dimanche minuit remporte la semaine, la couronne et un privilège pour le défi suivant.
          </p>

          {champion && (
            <ChampionPerk
              champion={champion.player}
              perk={perk}
              isChampion={champion.player.id === meId}
              locked={locked}
              zones={zones}
              currentZoneId={zone.id}
              runsThisWeek={ranking.reduce((n, e) => n + e.runs, 0)}
            />
          )}

          <ol className="mt-8 flex flex-col">
            {ranking.map((e, i) => {
              const gap = e.best && leader?.best && i > 0 ? advantage(zone.type, e.best.value, leader.best.value) : null;
              return (
                <li
                  key={e.player.id}
                  className={`grid grid-cols-[4px_minmax(0,1fr)_auto] items-center gap-4 border-t border-line ${
                    i === 0 && e.best ? "h-20" : "h-14"
                  }`}
                >
                  <span
                    className={`w-1 rounded-full ${i === 0 && e.best ? "h-10" : "h-6"}`}
                    style={{ background: e.player.color, opacity: e.best ? 1 : 0.35 }}
                  />
                  <span className={`truncate ${e.best ? "text-ink" : "text-ink-3"} ${i === 0 && e.best ? "text-[20px] font-medium" : "text-[16px]"}`}>
                    {e.player.name}
                    <Crown player={e.player} className="ml-2" size={i === 0 && e.best ? 16 : 14} />
                    {i === 0 && e.best && <span className="ml-3 text-[13px] font-normal text-sodium">en tête</span>}
                  </span>
                  {e.best ? (
                    <span className="flex items-baseline gap-4">
                      {gap !== null && <span className="text-[13px] text-ink-2 tabular-nums">{formatGap(zone.type, gap)}</span>}
                      <Value
                        type={zone.type}
                        value={e.best.value}
                        className={i === 0 ? "text-[32px] font-medium" : "text-[20px]"}
                      />
                    </span>
                  ) : (
                    <span className="text-ink-3">pas encore roulé</span>
                  )}
                </li>
              );
            })}
          </ol>

          {allTime && (
            <p className="mt-4 text-ink-2">
              Record absolu de la zone :{" "}
              <Value type={zone.type} value={allTime.best.value} className="text-ink" /> par {allTime.player.name} <Crown player={allTime.player} size={12} />
            </p>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3 lg:mt-auto lg:pt-8">
            {loggedIn && (
              <Link
                href={`/ajouter?zone=${zone.slug}`}
                className="press flex h-12 items-center gap-2 rounded-lg bg-ink px-5 font-medium text-ground hover:bg-white"
              >
                <Plus size={18} strokeWidth={1.75} />
                Poser mon score
              </Link>
            )}
            <Link
              href={`/zones/${zone.slug}`}
              className="press flex h-12 items-center gap-2 rounded-lg bg-raised px-5 hairline hover:bg-[#2a2a2d]"
            >
              Historique de la zone
              <ArrowRight size={16} strokeWidth={1.5} />
            </Link>
          </div>
        </div>

        <div className="relative min-h-[320px] border-t border-line lg:border-t-0 lg:border-l">
          <ChallengeMap zone={zone} color={leader?.player.color ?? allTime?.player.color ?? null} />
        </div>
      </div>

      {last && (
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line px-6 py-4 text-[14px] sm:px-10">
          <p className="text-ink-2">
            Semaine dernière · {last.challenge.zone.nameFr} :{" "}
            {lastWinner?.best ? (
              <>
                <span className="text-ink">{lastWinner.player.name}</span> l'emporte avec{" "}
                <Value type={last.challenge.zone.type} value={lastWinner.best.value} className="text-ink" />
                {last.streak > 1 && <span className="text-sodium"> · {last.streak} semaines de suite</span>}
              </>
            ) : (
              "personne n'a roulé"
            )}
          </p>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-2">
            {wins.length > 0 && <span>Défis gagnés</span>}
            {wins.map((w) => (
              <span key={w.player.id} className="flex items-center gap-2">
                <span className="size-2 rounded-full" style={{ background: w.player.color }} />
                <span className="text-ink">{w.player.name}</span>
                <span className="tabular-nums">{w.count}</span>
              </span>
            ))}
            <Link href="/joueurs#palmares" className="flex items-center gap-1 text-ink-2 underline-offset-4 hover:text-ink hover:underline">
              Palmarès
              <ArrowRight size={14} strokeWidth={1.5} />
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
