"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Car, Crown as CrownIcon, Play, X } from "lucide-react";
import { markDigestSeen } from "@/app/actions";
import { formatGap } from "@/lib/activities";
import type { Digest, TakenRecord } from "@/lib/digest";
import type { PublicPlayer } from "@/lib/data";
import { formatShortDate, parisEndOfDay } from "@/lib/week";
import { Crown } from "./crown";
import { Value } from "./value";

/** Récapitulatif en mode duel : records perdus face au rival, puis le défi de la semaine */
export function DigestModal({ digest, firstTime }: { digest: Digest; firstTime: boolean }) {
  const [open, setOpen] = useState(true);
  const [, start] = useTransition();
  const accept = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    start(() => markDigestSeen());
  };

  useEffect(() => {
    if (!open) return;
    accept.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const { me, taken, challenge, lastWeek } = digest;

  // Le rival principal : celui qui t'a pris le plus de zones
  const counts = new Map<number, { p: PublicPlayer; n: number }>();
  for (const t of taken) counts.set(t.player.id, { p: t.player, n: (counts.get(t.player.id)?.n ?? 0) + 1 });
  const rivals = [...counts.values()].sort((a, b) => b.n - a.n);
  const rival = rivals[0]?.p ?? null;

  return (
    <div className="fixed inset-0 z-[3000] grid place-items-center bg-black/75 p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="duel-title"
        onClick={(e) => e.stopPropagation()}
        className="enter flex max-h-[88dvh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl bg-card shadow-[0_24px_64px_rgb(0_0_0/0.55)] hairline"
      >
        {/* Écran VS */}
        <div className="relative border-b border-line px-6 pt-5 pb-6">
          <button
            onClick={close}
            aria-label="Fermer"
            className="absolute top-4 right-4 grid size-8 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-raised hover:text-ink"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
          <p className="text-[13px] text-ink-3">{firstTime ? "Ces 7 derniers jours" : `Depuis ${relative(digest.since)}`}</p>

          {rival && (
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
              <Fighter player={rival} label="Ton rival" align="left" />
              <span className="num text-[28px] leading-none font-medium text-ink-3">VS</span>
              <Fighter player={me} label="Toi" align="right" />
            </div>
          )}

          <h2 id="duel-title" className={`${rival ? "mt-5" : "mt-2"} text-[24px] leading-8 font-medium tracking-[-0.01em]`}>
            {headline(taken, rivals.length, rival, lastWeek)}
          </h2>
          <p className="mt-1 text-ink-2">{subline(taken, lastWeek)}</p>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto px-6 py-5">
          {lastWeek && <Verdict v={lastWeek} onGo={close} />}

          {taken.map((t) => (
            <DuelCard key={t.id} t={t} me={me} onGo={close} />
          ))}

          {challenge && (
            <section className="mt-1 rounded-xl px-4 py-3 hairline">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-[13px] text-sodium">
                  {challenge.newWeek && !firstTime ? "Nouveau défi de la semaine" : "Défi de la semaine"}
                </p>
                <p className="text-[12px] text-ink-3 tabular-nums">fin {endLabel(challenge.end)}</p>
              </div>
              <Link href="/" onClick={close} className="mt-0.5 block text-[16px] font-medium hover:underline hover:underline-offset-4">
                {challenge.zone.name}
              </Link>
              <p className="mt-0.5 text-[13px] text-ink-2">{challengeLine(challenge)}</p>
              {challenge.car && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-2">
                  <Car size={14} strokeWidth={1.5} className="text-sodium" />
                  Voiture imposée : <span className="text-ink">{challenge.car}</span>
                </p>
              )}
            </section>
          )}
        </div>

        <div className="flex items-center gap-3 border-t border-line px-6 py-4">
          <button
            ref={accept}
            onClick={close}
            className="press h-11 rounded-lg bg-ink px-5 font-medium text-ground hover:bg-white"
          >
            {taken.length || (lastWeek && !lastWeek.isMe) ? "Défi accepté" : "Bien reçu"}
          </button>
          {taken.length > 0 && (
            <button onClick={close} className="h-11 px-3 text-ink-2 transition-colors hover:text-ink">
              Plus tard
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Fighter({ player, label, align }: { player: PublicPlayer | null; label: string; align: "left" | "right" }) {
  const right = align === "right";
  return (
    <div className={`flex min-w-0 items-center gap-3 ${right ? "flex-row-reverse text-right" : ""}`}>
      <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: player?.color ?? "var(--color-line-strong)" }} />
      <div className="min-w-0">
        <p className="text-[12px] text-ink-3">{label}</p>
        <p className={`flex items-center gap-1.5 text-[18px] leading-6 font-medium ${right ? "justify-end" : ""}`} style={{ color: player?.color }}>
          <span className="truncate">{player?.name ?? "—"}</span>
          {player && <Crown player={player} size={16} />}
        </p>
      </div>
    </div>
  );
}

/** Une zone perdue : son score contre le tien, l'écart à combler et de quoi y retourner */
function DuelCard({ t, me, onGo }: { t: TakenRecord; me: PublicPlayer; onGo: () => void }) {
  const ratio = t.mine !== null ? Math.min(t.mine, t.value) / Math.max(t.mine, t.value) : 0;
  return (
    <article className="rounded-xl bg-raised px-4 py-4">
      <div className="flex items-baseline justify-between gap-4">
        <Link href={`/zones/${t.zone.slug}`} onClick={onGo} className="truncate text-[16px] font-medium hover:underline hover:underline-offset-4">
          {t.zone.name}
        </Link>
        {t.gap !== null && (
          <span className="shrink-0 text-[13px] text-ink-2 tabular-nums">{formatGap(t.zone.type, -t.gap)} à combler</span>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2">
        <ScoreBar player={t.player} type={t.zone.type} value={t.value} width={1} />
        {t.mine !== null && <ScoreBar player={me} label="Toi" type={t.zone.type} value={t.mine} width={ratio} />}
      </div>

      <p className="mt-3 text-[13px] text-ink-2">{taunt(t)}</p>

      <div className="mt-3 flex items-center gap-2">
        <Link
          href={`/ajouter?zone=${t.zone.slug}`}
          onClick={onGo}
          className="press flex h-9 items-center rounded-lg bg-ink px-4 text-[13px] font-medium text-ground hover:bg-white"
        >
          Relever le défi
        </Link>
        {t.youtubeUrl && (
          <a
            href={t.youtubeUrl}
            target="_blank"
            rel="noreferrer"
            className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] text-ink-2 transition-colors hover:bg-card hover:text-ink"
          >
            <Play size={16} strokeWidth={1.5} />
            Voir son run
          </a>
        )}
      </div>
    </article>
  );
}

function ScoreBar({
  player,
  label,
  type,
  value,
  width,
}: {
  player: PublicPlayer;
  label?: string;
  type: TakenRecord["zone"]["type"];
  value: number;
  width: number;
}) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-3">
      <span className="truncate text-[13px]" style={{ color: player.color }}>
        {label ?? player.name}
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-card">
        <span className="block h-full rounded-full" style={{ width: `${Math.max(4, width * 100)}%`, background: player.color }} />
      </span>
      <Value type={type} value={value} className="text-[13px] text-ink" />
    </div>
  );
}

function headline(taken: TakenRecord[], rivalCount: number, rival: PublicPlayer | null, lw: Digest["lastWeek"]) {
  if (taken.length === 0 && lw) return lw.isMe ? "La couronne est à toi" : `${lw.winner.name} prend la couronne`;
  if (taken.length === 0) return "Personne n'a osé toucher à tes records";
  if (rivalCount > 1) return `On t'a repris ${taken.length} zones`;
  if (taken.length === 1) return `${rival!.name} t'a repris ${taken[0].zone.name}`;
  return `${rival!.name} t'a repris ${taken.length} zones`;
}

function subline(taken: TakenRecord[], lw: Digest["lastWeek"]) {
  if (taken.length === 0 && lw) return lw.isMe ? "Et personne n'a osé toucher à tes records." : "La revanche commence maintenant.";
  if (taken.length === 0) return "Ta couronne tient toujours. Reste à défendre la semaine.";
  if (taken.length === 1) return "Doublé pendant ton absence. À toi de répondre.";
  return "Ton absence n'est pas passée inaperçue. À toi de répondre.";
}

/** Chambrage selon l'écart à combler */
function taunt(t: TakenRecord) {
  const p = t.pct;
  if (p === null) return "Tu n'as pas encore de score ici : c'est le moment d'en poser un.";
  if (p < 0.01) return "Perdu d'un cheveu. Un bon run et c'est réglé.";
  if (p < 0.05) return "Rien d'insurmontable. Il suffit d'y retourner.";
  if (p < 0.15) return "L'écart s'est creusé. Il va falloir sortir le grand jeu.";
  return "La barre est placée très haut. Défi relevé ou pas ?";
}

function challengeLine(c: NonNullable<Digest["challenge"]>) {
  if (!c.leader) return "Personne n'a encore roulé. Premier arrivé, premier servi.";
  if (c.myRank === 1) return "Tu es en tête. Défends ta place jusqu'à dimanche.";
  if (c.myRank && c.myGap !== null) return `Tu es ${c.myRank}e, ${formatGap(c.leader.type, c.myGap)} derrière ${c.leader.name}. Va le chercher.`;
  return `${c.leader.name} mène et tu n'as pas encore roulé. Va le chercher.`;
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

/** Verdict de la semaine écoulée : qui porte la couronne et qui impose la voiture */
function Verdict({ v, onGo }: { v: NonNullable<Digest["lastWeek"]>; onGo: () => void }) {
  return (
    <section className={`rounded-xl px-4 py-4 ${v.isMe ? "border border-sodium/60 bg-sodium/[0.06]" : "hairline"}`}>
      <p className="flex items-center gap-1.5 text-[13px] text-sodium">
        <CrownIcon size={14} strokeWidth={1.75} />
        Verdict · {formatShortDate(v.start)} → {formatShortDate(v.end)}
      </p>
      <p className="mt-1 text-[18px] leading-6 font-medium">
        {v.isMe ? "Tu remportes" : <span style={{ color: v.winner.color }}>{v.winner.name}</span>}
        {v.isMe ? " " : " remporte "}
        <Link href={`/zones/${v.zone.slug}`} onClick={onGo} className="hover:underline hover:underline-offset-4">
          {v.zone.name}
        </Link>
      </p>
      <p className="mt-1 text-[13px] text-ink-2">
        <Value type={v.zone.type} value={v.value} className="text-ink" />
        {v.isMe
          ? <>{v.runnerUp ? `, ${formatGap(v.zone.type, v.runnerUp.gap)} devant ${v.runnerUp.name}` : ""}.{v.streak > 1 ? ` ${v.streak} semaines de suite.` : ""} La couronne est à toi jusqu'à dimanche, et c'est toi qui imposes la voiture du défi.</>
          : <>{v.streak > 1 ? `, ${v.streak}e semaine de suite` : ""}. {v.myRank && v.myGap !== null ? `Tu finis ${v.myRank}e à ${formatGap(v.zone.type, v.myGap)}.` : "Tu n'as pas roulé."} Couronne et voiture imposée pour {v.winner.name} cette semaine.</>}
      </p>
      {v.chooseCar && (
        <Link
          href="/#voiture-imposee"
          onClick={onGo}
          className="press mt-3 inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-4 text-[13px] font-medium text-ground hover:bg-white"
        >
          <Car size={16} strokeWidth={1.5} />
          Imposer la voiture
        </Link>
      )}
    </section>
  );
}
