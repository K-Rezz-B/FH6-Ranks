"use client";

import { useMemo, useRef, useState } from "react";
import type { ActivityType } from "@/db/schema";
import { ACTIVITY_TYPES, advantage, formatGap, formatValue } from "@/lib/activities";
import { formatShortDate } from "@/lib/week";

export type ChartPlayer = { id: number; name: string; color: string };
/** Runs dans l'ordre chronologique */
export type ChartRun = { id: number; playerId: number; date: string; value: number };

type Mode = "lead" | "score";

/** Situation de la zone à la fin d'une journée où au moins un run a été posé */
type Day = {
  t: number;
  date: string;
  pb: Map<number, number>;
  leadId: number;
  /** Avance du leader sur le 2e, null s'il est seul */
  margin: number | null;
  /** Joueurs dont le record perso a changé ce jour-là */
  moved: Set<number>;
};

const DAY = 86400000;

export function EvolutionChart({
  type,
  players,
  runs,
  today,
}: {
  type: ActivityType;
  players: ChartPlayer[];
  runs: ChartRun[];
  today: string;
}) {
  const [mode, setMode] = useState<Mode>(players.length > 1 ? "lead" : "score");
  const [width, setWidth] = useState(880);
  const ro = useRef<ResizeObserver | null>(null);
  const setRef = (node: HTMLDivElement | null) => {
    ro.current?.disconnect();
    if (node) {
      ro.current = new ResizeObserver(([e]) => setWidth(Math.max(320, e.contentRect.width)));
      ro.current.observe(node);
    }
  };

  const higher = ACTIVITY_TYPES[type].higherIsBetter;
  const days = useMemo(() => replay(runs, type), [runs, type]);

  if (days.length === 0) {
    return <div className="grid h-[200px] place-items-center text-ink-3">La courbe apparaîtra au premier record</div>;
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4 px-4">
        <p className="text-[13px] text-ink-2">
          {mode === "lead"
            ? "Qui menait à la fin de chaque journée, et de combien"
            : higher
              ? "Record perso de chacun au fil des jours"
              : "Meilleur temps de chacun au fil des jours, le plus rapide en haut"}
        </p>
        {players.length > 1 && (
          <div className="flex shrink-0 gap-1 rounded-lg bg-page p-1 hairline">
            {(
              [
                ["lead", "Qui mène"],
                ["score", "Scores"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={`h-7 rounded-md px-3 text-[13px] transition-colors ${
                  mode === k ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={setRef} className="relative">
        {mode === "lead" ? (
          <LeadBars type={type} players={players} days={days} width={width} />
        ) : (
          <ScoreLines type={type} players={players} days={days} width={width} today={today} />
        )}
      </div>
    </div>
  );
}

/* ---------- Données ---------- */

function replay(runs: ChartRun[], type: ActivityType): Day[] {
  const higher = ACTIVITY_TYPES[type].higherIsBetter;
  const better = (a: number, b: number) => (higher ? a > b : a < b);
  const out: Day[] = [];
  const pb = new Map<number, number>();
  let lead: { id: number; v: number } | null = null;
  let cur: Day | null = null;
  for (const r of runs) {
    const t = Date.parse(`${r.date}T00:00:00Z`);
    if (!cur || cur.t !== t) {
      cur = { t, date: r.date, pb: new Map(), leadId: 0, margin: null, moved: new Set() };
      out.push(cur);
    }
    const prev = pb.get(r.playerId);
    if (prev === undefined || better(r.value, prev)) {
      pb.set(r.playerId, r.value);
      cur.moved.add(r.playerId);
    }
    if (!lead || better(r.value, lead.v)) lead = { id: r.playerId, v: r.value };
    cur.pb = new Map(pb);
    cur.leadId = lead.id;
    const others = [...pb].filter(([id]) => id !== lead!.id).map(([, v]) => v);
    cur.margin = others.length
      ? advantage(type, lead.v, others.reduce((a, b) => (better(a, b) ? a : b)))
      : null;
  }
  return out;
}

/* ---------- Vue « Qui mène » ---------- */

function LeadBars({
  type,
  players,
  days,
  width,
}: {
  type: ActivityType;
  players: ChartPlayer[];
  days: Day[];
  width: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const byId = new Map(players.map((p) => [p.id, p]));
  // À deux, chacun son côté de la ligne. À plus, tout au-dessus, couleur du leader.
  const duel = players.length === 2;
  const H = duel ? 300 : 220;
  const PAD = { top: 28, bottom: 36, left: 148, right: 24 };
  const ih = H - PAD.top - PAD.bottom;
  const iw = width - PAD.left - PAD.right;
  const mid = duel ? PAD.top + ih / 2 : PAD.top + ih;
  const half = duel ? ih / 2 - 18 : ih - 18;
  const maxMargin = Math.max(...days.map((d) => d.margin ?? 0), 1);
  const slot = iw / days.length;
  const barW = Math.min(44, slot * 0.6);
  const unit = ACTIVITY_TYPES[type].unit;
  const every = Math.ceil(56 / slot);

  return (
    <>
      <svg width={width} height={H} className="block select-none" onPointerLeave={() => setHover(null)}>
        {duel ? (
          <>
            <text x={PAD.left - 16} y={PAD.top + 8} textAnchor="end" className="text-[13px]" fill={players[0].color}>
              {players[0].name}
            </text>
            <text x={PAD.left - 16} y={PAD.top + 26} textAnchor="end" className="fill-ink-3 text-[12px]">
              devant
            </text>
            <text x={PAD.left - 16} y={PAD.top + ih - 22} textAnchor="end" className="text-[13px]" fill={players[1].color}>
              {players[1].name}
            </text>
            <text x={PAD.left - 16} y={PAD.top + ih - 4} textAnchor="end" className="fill-ink-3 text-[12px]">
              devant
            </text>
          </>
        ) : (
          <text x={PAD.left - 16} y={PAD.top + 8} textAnchor="end" className="fill-ink-3 text-[12px]">
            Avance du leader
          </text>
        )}
        <line x1={PAD.left} x2={width - PAD.right} y1={mid} y2={mid} stroke="var(--color-line-strong)" />

        {days.map((d, i) => {
          const leader = byId.get(d.leadId);
          const cx = PAD.left + slot * (i + 0.5);
          const h = d.margin === null ? 0 : Math.max(3, (d.margin / maxMargin) * half);
          const upward = !duel || d.leadId === players[0].id;
          const y0 = upward ? mid - h : mid;
          const labelY = upward ? mid - h - 8 : mid + h + 16;
          const dim = hover !== null && hover !== i;
          return (
            <g key={d.t} onPointerEnter={() => setHover(i)} style={{ opacity: dim ? 0.45 : 1 }}>
              <rect x={cx - slot / 2} y={PAD.top} width={slot} height={ih} fill="transparent" />
              {d.margin !== null && (
                <rect x={cx - barW / 2} y={y0} width={barW} height={h} rx={3} fill={leader?.color ?? "#5a5a5f"} />
              )}
              <text x={cx} y={labelY} textAnchor="middle" className="fill-ink text-[12px] tabular-nums">
                {d.margin === null ? "seul" : formatGap(type, d.margin)}
              </text>
              {(i % every === 0 || i === days.length - 1) && (
                <text x={cx} y={H - 12} textAnchor="middle" className="fill-ink-3 text-[11px] tabular-nums">
                  {formatShortDate(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hover !== null && (
        <Tooltip
          left={Math.min(PAD.left + slot * (hover + 0.5) + barW / 2 + 8, width - 260)}
          top={8}
          day={days[hover]}
          players={players}
          type={type}
          unit={unit}
        />
      )}
    </>
  );
}

/* ---------- Vue « Scores » ---------- */

function ScoreLines({
  type,
  players,
  days,
  width,
  today,
}: {
  type: ActivityType;
  players: ChartPlayer[];
  days: Day[];
  width: number;
  today: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const H = 300;
  const PAD = { top: 16, right: 156, bottom: 32, left: 72 };
  const higher = ACTIVITY_TYPES[type].higherIsBetter;
  const unit = ACTIVITY_TYPES[type].unit;
  const iw = width - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const tLast = Math.max(Date.parse(`${today}T00:00:00Z`), days.at(-1)!.t);
  const t0 = Math.min(days[0].t, tLast - 6 * DAY);
  const t1 = tLast + DAY;
  const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0)) * iw;
  const xEnd = x(tLast + DAY / 2);

  const all = days.flatMap((d) => [...d.pb.values()]);
  const ticks = niceTicks(Math.min(...all), Math.max(...all));
  const lo = ticks[0];
  const hi = ticks.at(-1)!;
  const y = (v: number) => PAD.top + (higher ? (hi - v) / (hi - lo) : (v - lo) / (hi - lo)) * ih;

  const lines = players
    .map((p) => {
      const pts = days.filter((d) => d.pb.has(p.id));
      if (!pts.length) return null;
      let d = `M${x(pts[0].t)},${y(pts[0].pb.get(p.id)!)}`;
      for (const q of pts.slice(1)) d += `H${x(q.t)}V${y(q.pb.get(p.id)!)}`;
      d += `H${xEnd}`;
      return { p, pts, d, last: pts.at(-1)!.pb.get(p.id)! };
    })
    .filter((l) => l !== null);

  const labels = lines.map((l) => ({ l, ty: y(l.last) })).sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < labels.length; i++) if (labels[i].ty - labels[i - 1].ty < 34) labels[i].ty = labels[i - 1].ty + 34;
  const xTicks = timeTicks(t0, t1, Math.max(2, Math.floor(iw / 110)));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const mx = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = -1;
    let dist = 40;
    days.forEach((d, i) => {
      const dd = Math.abs(x(d.t) - mx);
      if (dd < dist) {
        dist = dd;
        best = i;
      }
    });
    setHover(best >= 0 ? best : null);
  };

  return (
    <>
      <svg width={width} height={H} className="block touch-none select-none" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={xEnd} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
            <text x={PAD.left - 12} y={y(v)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular-nums">
              {formatValue(type, v)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - 10} textAnchor="middle" className="fill-ink-3 text-[11px] tabular-nums">
            {formatShortDate(new Date(t).toISOString().slice(0, 10))}
          </text>
        ))}
        {hover !== null && (
          <line x1={x(days[hover].t)} x2={x(days[hover].t)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--color-line-strong)" />
        )}
        {lines.map(({ p, pts, d }) => (
          <g key={p.id}>
            <path d={d} fill="none" stroke={p.color} strokeWidth={2} strokeLinejoin="round" />
            {pts
              .filter((q, i) => i === 0 || q.moved.has(p.id))
              .map((q) => (
                <circle key={q.t} cx={x(q.t)} cy={y(q.pb.get(p.id)!)} r={3.5} fill={p.color} stroke="var(--color-card)" strokeWidth={2} />
              ))}
          </g>
        ))}
        {labels.map(({ l, ty }) => (
          <g key={l.p.id} transform={`translate(${xEnd + 12},${ty})`}>
            <text dy="-0.2em" className="fill-ink text-[13px]">
              {l.p.name}
            </text>
            <text dy="1.1em" className="text-[12px] tabular-nums" fill={l.p.color}>
              {formatValue(type, l.last)}
              {unit ? ` ${unit}` : ""}
            </text>
          </g>
        ))}
      </svg>
      {hover !== null && (
        <Tooltip left={Math.min(x(days[hover].t) + 12, width - 260)} top={8} day={days[hover]} players={players} type={type} unit={unit} />
      )}
    </>
  );
}

/* ---------- Commun ---------- */

function Tooltip({
  left,
  top,
  day,
  players,
  type,
  unit,
}: {
  left: number;
  top: number;
  day: Day;
  players: ChartPlayer[];
  type: ActivityType;
  unit: string;
}) {
  const rows = players
    .filter((p) => day.pb.has(p.id))
    .sort((a, b) => (a.id === day.leadId ? -1 : b.id === day.leadId ? 1 : 0));
  return (
    <div
      className="pointer-events-none absolute z-10 min-w-[240px] whitespace-nowrap rounded-lg bg-raised px-3 py-2 text-[13px] shadow-[0_8px_24px_rgb(0_0_0/0.4)] hairline"
      style={{ left, top }}
    >
      <div className="text-ink-2">Fin de journée, {formatShortDate(day.date)}</div>
      {rows.map((p) => (
        <div key={p.id} className="mt-1 flex items-center gap-2">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className={day.moved.has(p.id) ? "text-ink" : "text-ink-2"}>{p.name}</span>
          <span className="ml-auto pl-4 tabular-nums">
            {formatValue(type, day.pb.get(p.id)!)}
            {unit ? ` ${unit}` : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

function niceTicks(min: number, max: number): number[] {
  if (min === max) {
    const pad = Math.abs(min) * 0.05 || 1;
    min -= pad;
    max += pad;
  }
  const span = max - min;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const lo = Math.floor((min - span * 0.08) / step) * step;
  const hi = Math.ceil((max + span * 0.08) / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

function timeTicks(t0: number, t1: number, count: number) {
  const step = Math.max(DAY, Math.round((t1 - t0) / count / DAY) * DAY);
  const out: number[] = [];
  const start = Math.ceil(t0 / DAY) * DAY;
  for (let t = start; t <= t1 - step / 3; t += step) out.push(t);
  return out;
}
