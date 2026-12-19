"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Plus, X } from "lucide-react";
import { markDigestSeen } from "@/app/actions";
import { formatGap } from "@/lib/activities";
import type { Digest, DigestEvent } from "@/lib/digest";
import { formatShortDate, parisEndOfDay } from "@/lib/week";
import { Value } from "./value";

export function DigestModal({ digest, firstTime }: { digest: Digest; firstTime: boolean }) {
  const [open, setOpen] = useState(true);
  const [, start] = useTransition();
  const closeBtn = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    start(() => markDigestSeen());
  };

  useEffect(() => {
    if (!open) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const { taken, others, newPlayers, challenge } = digest;
  const quiet = taken.length === 0 && others.length === 0 && newPlayers.length === 0;

  return (
    <div className="fixed inset-0 z-[3000] grid place-items-center bg-black/70 p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="digest-title"
        onClick={(e) => e.stopPropagation()}
        className="enter flex max-h-[85dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl bg-card shadow-[0_24px_64px_rgb(0_0_0/0.5)] hairline"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 id="digest-title" className="text-[20px] leading-7 font-medium">
              {taken.length > 0 ? (taken.length > 1 ? `On t'a repris ${taken.length} records` : "On t'a repris un record") : "Depuis ta dernière visite"}
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-3">
              {firstTime ? "Les 7 derniers jours" : `Depuis ${relative(digest.since)}`}
            </p>
          </div>
          <button
            onClick={close}
            aria-label="Fermer"
            className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-raised hover:text-ink"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex flex-col gap-6 overflow-y-auto px-6 py-5">
          {taken.length > 0 && (
            <section>
              <ul className="flex flex-col gap-2">
                {taken.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 rounded-xl bg-raised px-4 py-3">
                    <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: e.player.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate">
                        <span style={{ color: e.player.color }}>{e.player.name}</span> sur{" "}
                        <Link href={`/zones/${e.zone.slug}`} onClick={close} className="hover:underline hover:underline-offset-4">
                          {e.zone.name}
                        </Link>
                      </p>
                      <p className="text-[13px] text-ink-2">
                        <Value type={e.zone.type} value={e.value} className="text-ink" />
                        {e.gap !== null && <span className="tabular-nums">, {formatGap(e.zone.type, e.gap)} devant toi</span>}
                      </p>
                    </div>
                    <Link
                      href={`/ajouter?zone=${e.zone.slug}`}
                      onClick={close}
                      className="press flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-medium text-ground hover:bg-white"
                    >
                      <Plus size={16} strokeWidth={1.75} />
                      Le reprendre
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(others.length > 0 || newPlayers.length > 0) && (
            <section>
              {taken.length > 0 && <h3 className="mb-2 text-[13px] text-ink-3">Aussi</h3>}
              <ul className="flex flex-col">
                {newPlayers.map((p) => (
                  <li key={`p${p.id}`} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
                    <span className="h-4 w-[3px] shrink-0 rounded-full" style={{ background: p.color }} />
                    <span>
                      <span style={{ color: p.color }}>{p.name}</span> a rejoint FH6 Ranks
                    </span>
                  </li>
                ))}
                {others.map((e) => (
                  <EventLine key={e.id} e={e} onNavigate={close} />
                ))}
              </ul>
            </section>
          )}

          {quiet && <p className="text-ink-2">Aucun nouveau score depuis ta dernière visite.</p>}

          {challenge && (
            <section className="rounded-xl bg-page px-4 py-3 hairline">
              <p className="text-[13px] text-sodium">
                {challenge.newWeek ? "Nouveau défi de la semaine" : "Défi de la semaine"}
              </p>
              <Link href="/" onClick={close} className="mt-0.5 block text-[16px] font-medium hover:underline hover:underline-offset-4">
                {challenge.zone.name}
              </Link>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {challengeLine(challenge)} · fin {endLabel(challenge.end)}
              </p>
            </section>
          )}
        </div>

        <div className="border-t border-line px-6 py-4">
          <button
            ref={closeBtn}
            onClick={close}
            className="press h-10 w-full rounded-lg bg-raised font-medium hairline hover:bg-[#2a2a2d] sm:w-auto sm:px-5"
          >
            C'est noté
          </button>
        </div>
      </div>
    </div>
  );
}

function EventLine({ e, onNavigate }: { e: DigestEvent; onNavigate: () => void }) {
  const verb =
    e.kind === "forMe"
      ? "Score ajouté pour toi"
      : e.kind === "lead"
        ? e.from
          ? `${e.player.name} reprend la tête à ${e.from.name}`
          : `${e.player.name} pose le premier record`
        : e.gap === null
          ? `${e.player.name} pose son premier score`
          : `${e.player.name} progresse`;
  return (
    <li className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0">
      <span className="h-4 w-[3px] shrink-0 rounded-full" style={{ background: e.player.color }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px]">
          {verb} ·{" "}
          <Link href={`/zones/${e.zone.slug}`} onClick={onNavigate} className="text-ink-2 hover:text-ink hover:underline hover:underline-offset-4">
            {e.zone.name}
          </Link>
        </p>
      </div>
      <span className="shrink-0 text-right text-[13px]">
        <Value type={e.zone.type} value={e.value} />
        {e.gap !== null && e.gap !== 0 && (
          <span className="ml-2 text-ink-3 tabular-nums">{formatGap(e.zone.type, e.gap)}</span>
        )}
      </span>
    </li>
  );
}

function challengeLine(c: NonNullable<Digest["challenge"]>) {
  if (!c.leader) return "Personne n'a encore roulé";
  if (c.myRank === 1) return "Tu es en tête";
  if (c.myRank && c.myGap !== null) return `Tu es ${c.myRank}e, ${formatGap(c.leader.type, c.myGap)} derrière ${c.leader.name}`;
  return `${c.leader.name} mène, tu n'as pas encore roulé`;
}

function endLabel(endIso: string) {
  const left = parisEndOfDay(endIso) - Date.now();
  const days = Math.floor(left / 86400000);
  if (left <= 0) return "aujourd'hui";
  if (days === 0) return `dans ${Math.max(1, Math.floor(left / 3600000))} h`;
  return `dans ${days} j`;
}

/** « hier à 22 h 14 », « aujourd'hui à 9 h 05 », « le 16 déc. à 21 h 30 » (heure de Paris) */
function relative(iso: string) {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(x);
  const time = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "numeric", minute: "2-digit" })
    .format(d)
    .replace(":", " h ");
  const today = day(new Date());
  const yesterday = day(new Date(Date.now() - 86400000));
  if (day(d) === today) return `aujourd'hui à ${time}`;
  if (day(d) === yesterday) return `hier à ${time}`;
  return `le ${formatShortDate(day(d))} à ${time}`;
}
