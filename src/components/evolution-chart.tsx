"use client";

import { useMemo, useRef, useState } from "react";
import type { ActivityType } from "@/db/schema";
import { ACTIVITY_TYPES, advantage, formatGap, formatValue } from "@/lib/activities";
import { formatShortDate } from "@/lib/week";

export type ChartPlayer = { id: number; name: string; color: string };
/** Runs dans l'ordre chronologique */
export type ChartRun = { id: number; playerId: number; date: string; value: number };

type Mode = "gap" | "score";

type State = {
  t: number;
  date: string;
  pb: Map<number, number>;
  leadId: number;
  leadValue: number;
  /** Joueurs dont le record perso a changé ce jour-là */
  moved: Set<number>;
};

const H = 300;
const STRIP = 20;
const PAD = { top: 16 + STRIP, right: 156, bottom: 32, left: 72 };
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
  // Seul sur la zone, l'écart n'a pas de sens : on montre les scores
  const [mode, setMode] = useState<Mode>(players.length > 1 ? "gap" : "score");
  const [width, setWidth] = useState(880);
  const [hover, setHover] = useState<{ playerId: number; state: State } | null>(null);
  const ro = useRef<ResizeObserver | null>(null);
  const setRef = (node: HTMLDivElement | null) => {
    ro.current?.disconnect();
    if (node) {
      ro.current = new ResizeObserver(([e]) => setWidth(Math.max(320, e.contentRect.width)));
      ro.current.observe(node);
    }
  };

  const higher = ACTIVITY_TYPES[type].higherIsBetter;
  const unit = ACTIVITY_TYPES[type].unit;
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  // Rejoue les runs jour par jour : records perso et record de la zone à chaque date
  const states = useMemo(() => {
    const out: State[] = [];
    const pb = new Map<number, number>();
    let lead: { id: number; v: number } | null = null;
    let cur: State | null = null;
    for (const r of runs) {
      const t = Date.parse(`${r.date}T00:00:00Z`);
      if (!cur || cur.t !== t) {
        cur = { t, date: r.date, pb: new Map(), leadId: 0, leadValue: 0, moved: new Set() };
        out.push(cur);
      }
      const prev = pb.get(r.playerId);
      if (prev === undefined || (higher ? r.value > prev : r.value < prev)) {
        pb.set(r.playerId, r.value);
        cur.moved.add(r.playerId);
      }
      if (!lead || (higher ? r.value > lead.v : r.value < lead.v)) lead = { id: r.playerId, v: r.value };
      cur.pb = new Map(pb);
      cur.leadId = lead.id;
      cur.leadValue = lead.v;
    }
    return out;
  }, [runs, higher]);

  if (states.length === 0) {
    return (
      <div className="grid h-[200px] place-items-center text-ink-3">La courbe apparaîtra au premier record</div>
    );
  }

  const iw = width - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const tFirst = states[0].t;
  const tLast = Math.max(Date.parse(`${today}T00:00:00Z`), states.at(-1)!.t);
  const t0 = Math.min(tFirst, tLast - 6 * DAY);
  const t1 = tLast + DAY;
  const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0)) * iw;
  const xEnd = x(tLast + DAY / 2);

  // Valeur tracée pour un joueur à un état donné
  const valueAt = (s: State, id: number) => {
    const v = s.pb.get(id);
    if (v === undefined) return undefined;
    return mode === "gap" ? advantage(type, v, s.leadValue) : v;
  };

  const all = states.flatMap((s) => players.map((p) => valueAt(s, p.id)).filter((v): v is number => v !== undefined));
  let y: (v: number) => number;
  let ticks: number[];
  if (mode === "gap") {
    // Échelle compressée : un écart de 600 reste visible à côté d'un écart de 20 000
    const maxAbs = Math.max(1, ...all.map((v) => Math.abs(v)));
    const k = maxAbs / 60;
    const g = (v: number) => Math.log1p(Math.abs(v) / k);
    const gMax = g(maxAbs) * 1.06;
    y = (v) => PAD.top + (g(v) / gMax) * ih;
    ticks = gapTicks(maxAbs, (v) => y(-v), 26);
  } else {
    ticks = niceTicks(Math.min(...all), Math.max(...all));
    const lo = ticks[0];
    const hi = ticks.at(-1)!;
    // Le meilleur est toujours en haut, même quand moins c'est mieux
    y = (v) => PAD.top + (higher ? (hi - v) / (hi - lo) : (v - lo) / (hi - lo)) * ih;
  }

  const lines = players
    .map((p) => {
      const pts = states.map((s) => ({ s, v: valueAt(s, p.id) })).filter((q): q is { s: State; v: number } => q.v !== undefined);
      if (pts.length === 0) return null;
      let d = `M${x(pts[0].s.t)},${y(pts[0].v)}`;
      for (let i = 1; i < pts.length; i++) d += `H${x(pts[i].s.t)}V${y(pts[i].v)}`;
      d += `H${xEnd}`;
      return { p, pts, d, last: pts.at(-1)! };
    })
    .filter((l) => l !== null);

  // Étiquettes de fin de ligne, écartées pour ne pas se chevaucher
  const labels = lines.map((l) => ({ l, ty: y(l.last.v) })).sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < labels.length; i++) if (labels[i].ty - labels[i - 1].ty < 34) labels[i].ty = labels[i - 1].ty + 34;

  const xTicks = timeTicks(t0, t1, Math.max(2, Math.floor(iw / 110)));
  const fmtAxis = (v: number) => (mode === "gap" ? (v === 0 ? "record" : formatGap(type, v)) : formatValue(type, v));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best: { playerId: number; state: State } | null = null;
    let dist = 36 * 36;
    for (const l of lines)
      for (const q of l.pts) {
        if (!q.s.moved.has(l.p.id) && q.s !== l.pts[0].s) continue;
        const dd = (x(q.s.t) - mx) ** 2 + (y(q.v) - my) ** 2;
        if (dd < dist) {
          dist = dd;
          best = { playerId: l.p.id, state: q.s };
        }
      }
    setHover(best);
  };

  const hp = hover ? byId.get(hover.playerId) : null;
  const hv = hover ? hover.state.pb.get(hover.playerId) : undefined;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4 px-3">
        <p className="text-[13px] text-ink-3">
          {mode === "gap"
            ? "Distance de chacun au record de la zone, jour après jour"
            : higher
              ? "Record perso de chacun, jour après jour"
              : "Meilleur temps de chacun, le plus rapide en haut"}
        </p>
        <div className="flex gap-1 rounded-lg bg-page p-1 hairline">
          {(
            [
              ["gap", "Écart"],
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
      </div>

      <div ref={setRef} className="relative">
        <svg
          width={width}
          height={H}
          className="block touch-none select-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {/* Bandeau : qui détenait le record */}
          <text x={PAD.left - 12} y={10} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px]">
            En tête
          </text>
          {states.map((s, i) => {
            const xa = x(s.t);
            const xb = i + 1 < states.length ? x(states[i + 1].t) : xEnd;
            return (
              <rect
                key={s.t}
                x={xa}
                y={4}
                width={Math.max(1, xb - xa - 1)}
                height={12}
                rx={2}
                fill={byId.get(s.leadId)?.color ?? "#5a5a5f"}
              />
            );
          })}

          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={PAD.left}
                x2={xEnd}
                y1={y(v)}
                y2={y(v)}
                stroke={mode === "gap" && v === 0 ? "var(--color-line-strong)" : "var(--color-line)"}
              />
              <text x={PAD.left - 12} y={y(v)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular-nums">
                {fmtAxis(v)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={H - 10} textAnchor="middle" className="fill-ink-3 text-[11px] tabular-nums">
              {formatShortDate(new Date(t).toISOString().slice(0, 10))}
            </text>
          ))}

          {lines.map(({ p, pts, d }) => (
            <g key={p.id}>
              <path d={d} fill="none" stroke={p.color} strokeWidth={2} strokeLinejoin="round" />
              {pts
                .filter((q, i) => i === 0 || q.s.moved.has(p.id))
                .map((q) => (
                  <circle key={q.s.t} cx={x(q.s.t)} cy={y(q.v)} r={3.5} fill={p.color} stroke="var(--color-card)" strokeWidth={2} />
                ))}
            </g>
          ))}

          {labels.map(({ l, ty }) => {
            const leads = l.last.s.leadId === l.p.id && l.last.s === states.at(-1);
            return (
              <g key={l.p.id} transform={`translate(${xEnd + 12},${ty})`}>
                <text dy="-0.2em" className="fill-ink text-[13px]">
                  {l.p.name}
                </text>
                <text dy="1.1em" className="text-[12px] tabular-nums" fill={l.p.color}>
                  {mode === "gap"
                    ? leads
                      ? "détient le record"
                      : `${formatGap(type, l.last.v)}${unit ? ` ${unit}` : ""}`
                    : `${formatValue(type, l.last.v)}${unit ? ` ${unit}` : ""}`}
                </text>
              </g>
            );
          })}

          {hover && hv !== undefined && (
            <g pointerEvents="none">
              <line x1={x(hover.state.t)} x2={x(hover.state.t)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--color-line-strong)" />
              <circle
                cx={x(hover.state.t)}
                cy={y(valueAt(hover.state, hover.playerId)!)}
                r={6}
                fill="none"
                stroke="var(--color-ink)"
                strokeWidth={1.5}
              />
            </g>
          )}
        </svg>

        {hover && hp && hv !== undefined && (
          <div
            className="pointer-events-none absolute z-10 rounded-lg bg-raised px-3 py-2 text-[13px] shadow-[0_8px_24px_rgb(0_0_0/0.4)] hairline"
            style={{
              left: Math.min(x(hover.state.t) + 12, width - 220),
              top: Math.max(0, y(valueAt(hover.state, hover.playerId)!) - 72),
            }}
          >
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full" style={{ background: hp.color }} />
              {hp.name}
              <span className="text-ink-3">{formatShortDate(hover.state.date)}</span>
            </div>
            <div className="mt-0.5 tabular-nums">
              {formatValue(type, hv)}
              {unit ? ` ${unit}` : ""}
            </div>
            <div className="text-ink-3">
              {hover.state.leadId === hover.playerId
                ? "détient le record"
                : `${formatGap(type, advantage(type, hv, hover.state.leadValue))} sur ${byId.get(hover.state.leadId)?.name}`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Graduations de l'échelle compressée des écarts : 0, puis des valeurs rondes
 * (100, 500, 1 000, 5 000…) assez espacées à l'écran, en négatif.
 */
function gapTicks(maxAbs: number, py: (v: number) => number, minPx: number): number[] {
  const cands: number[] = [];
  for (let e = -3; e <= 7; e++) for (const m of [1, 2, 5]) cands.push(m * 10 ** e);
  const out = [0];
  let lastY = py(0);
  for (const c of cands) {
    if (c > maxAbs * 1.05) break;
    const yy = py(c);
    if (yy - lastY >= minPx) {
      out.push(-c);
      lastY = yy;
    }
  }
  return out;
}

/** Graduations rondes pour la vue des scores */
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
