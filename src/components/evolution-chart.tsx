"use client";

import { useMemo, useRef, useState } from "react";
import type { ActivityType } from "@/db/schema";
import { ACTIVITY_TYPES, formatValue, formatWithUnit } from "@/lib/activities";
import { formatShortDate } from "@/lib/week";

export type Series = {
  player: { id: number; name: string; color: string };
  runs: { id: number; date: string; value: number }[];
};

type Point = { id: number; t: number; date: string; value: number; pb: boolean; playerId: number };

const H = 320;
const PAD = { top: 16, right: 148, bottom: 32, left: 64 };
const DAY = 86400000;

export function EvolutionChart({
  type,
  series,
  today,
}: {
  type: ActivityType;
  series: Series[];
  today: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(880);
  const [hover, setHover] = useState<Point | null>(null);
  const higher = ACTIVITY_TYPES[type].higherIsBetter;

  // Mesure de la largeur disponible
  const ro = useRef<ResizeObserver | null>(null);
  const setRef = (node: HTMLDivElement | null) => {
    ro.current?.disconnect();
    wrap.current = node;
    if (node) {
      ro.current = new ResizeObserver(([e]) => setWidth(Math.max(320, e.contentRect.width)));
      ro.current.observe(node);
    }
  };

  const model = useMemo(() => {
    const tEnd = Date.parse(`${today}T00:00:00Z`);
    const lines = series.map((s) => {
      let best: number | null = null;
      const pts: Point[] = s.runs.map((r) => {
        const pb = best === null || (higher ? r.value > best : r.value < best);
        if (pb) best = r.value;
        return { id: r.id, t: Date.parse(`${r.date}T00:00:00Z`), date: r.date, value: r.value, pb, playerId: s.player.id };
      });
      return { player: s.player, pts, best };
    });
    const all = lines.flatMap((l) => l.pts);
    if (all.length === 0) return null;
    let t0 = Math.min(...all.map((p) => p.t));
    let t1 = Math.max(tEnd, ...all.map((p) => p.t));
    if (t1 - t0 < 7 * DAY) t0 = t1 - 7 * DAY;
    t1 += DAY;
    const values = all.map((p) => p.value);
    const [y0, y1, ticks] = niceRange(Math.min(...values), Math.max(...values));
    return { lines, t0, t1, y0, y1, ticks };
  }, [series, today, higher]);

  if (!model) {
    return (
      <div className="grid h-[200px] place-items-center rounded-2xl bg-card text-ink-3 hairline">
        La courbe apparaîtra au premier record
      </div>
    );
  }

  const { lines, t0, t1, y0, y1, ticks } = model;
  const iw = width - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0)) * iw;
  // Le meilleur est toujours en haut, même quand moins c'est mieux
  const y = (v: number) => PAD.top + (higher ? (y1 - v) / (y1 - y0) : (v - y0) / (y1 - y0)) * ih;
  const tEnd = Math.max(Date.parse(`${today}T00:00:00Z`), ...lines.flatMap((l) => l.pts.map((p) => p.t)));

  // Étiquettes de fin de ligne, écartées pour ne pas se chevaucher
  const labels = lines
    .filter((l) => l.best !== null)
    .map((l) => ({ l, ty: y(l.best!) }))
    .sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < labels.length; i++)
    if (labels[i].ty - labels[i - 1].ty < 34) labels[i].ty = labels[i - 1].ty + 34;

  const xTicks = timeTicks(t0, t1, Math.max(2, Math.floor(iw / 120)));
  const allPts = lines.flatMap((l) => l.pts);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best: Point | null = null;
    let dist = 32 * 32;
    for (const p of allPts) {
      const d = (x(p.t) - mx) ** 2 + (y(p.value) - my) ** 2;
      if (d < dist) {
        dist = d;
        best = p;
      }
    }
    setHover(best);
  };

  const hoverPlayer = hover ? lines.find((l) => l.player.id === hover.playerId)?.player : null;

  return (
    <div ref={setRef} className="relative">
      <svg
        width={width}
        height={H}
        className="block touch-none select-none"
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={PAD.left + iw} y1={y(v)} y2={y(v)} stroke="var(--color-line)" />
            <text x={PAD.left - 12} y={y(v)} dy="0.32em" textAnchor="end" className="num fill-ink-3 text-[11px]">
              {formatValue(type, v)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - 10} textAnchor="middle" className="num fill-ink-3 text-[11px]">
            {formatShortDate(new Date(t).toISOString().slice(0, 10))}
          </text>
        ))}

        {lines.map(({ player, pts }) => {
          const pbs = pts.filter((p) => p.pb);
          if (pbs.length === 0) return null;
          let d = `M${x(pbs[0].t)},${y(pbs[0].value)}`;
          for (let i = 1; i < pbs.length; i++) d += `H${x(pbs[i].t)}V${y(pbs[i].value)}`;
          d += `H${x(tEnd)}`;
          return (
            <g key={player.id}>
              <path d={d} fill="none" stroke={player.color} strokeWidth={2} strokeLinejoin="round" />
              {pts.map((p) =>
                p.pb ? (
                  <circle key={p.id} cx={x(p.t)} cy={y(p.value)} r={3.5} fill={player.color} stroke="var(--color-page)" strokeWidth={2} />
                ) : (
                  <circle key={p.id} cx={x(p.t)} cy={y(p.value)} r={2.5} fill="none" stroke={player.color} strokeOpacity={0.5} />
                ),
              )}
            </g>
          );
        })}

        {labels.map(({ l, ty }) => (
          <g key={l.player.id} transform={`translate(${x(tEnd) + 12},${ty})`}>
            <text dy="-0.2em" className="fill-ink text-[13px]">
              {l.player.name}
            </text>
            <text dy="1.1em" className="num text-[12px]" fill={l.player.color}>
              {formatWithUnit(type, l.best!)}
            </text>
          </g>
        ))}

        {hover && (
          <g pointerEvents="none">
            <line x1={x(hover.t)} x2={x(hover.t)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--color-line-strong)" />
            <circle cx={x(hover.t)} cy={y(hover.value)} r={6} fill="none" stroke="var(--color-ink)" strokeWidth={1.5} />
          </g>
        )}
      </svg>

      {hover && hoverPlayer && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-raised px-3 py-2 text-[13px] shadow-[0_8px_24px_rgb(0_0_0/0.4)] hairline"
          style={{
            left: Math.min(x(hover.t) + 12, width - 200),
            top: Math.max(0, y(hover.value) - 64),
          }}
        >
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ background: hoverPlayer.color }} />
            {hoverPlayer.name}
          </div>
          <div className="num mt-0.5">{formatWithUnit(type, hover.value)}</div>
          <div className="text-ink-3">
            {formatShortDate(hover.date)}
            {hover.pb ? "" : " · pas un record perso"}
          </div>
        </div>
      )}
    </div>
  );
}

function niceRange(min: number, max: number): [number, number, number[]] {
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const span = max - min;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const lo = Math.floor((min - span * 0.08) / step) * step;
  const hi = Math.ceil((max + span * 0.08) / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return [lo, hi, ticks];
}

function timeTicks(t0: number, t1: number, count: number) {
  const step = Math.max(DAY, Math.round((t1 - t0) / count / DAY) * DAY);
  const out: number[] = [];
  const start = Math.ceil(t0 / DAY) * DAY;
  for (let t = start; t <= t1 - step / 3; t += step) out.push(t);
  return out;
}
