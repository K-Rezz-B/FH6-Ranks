"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { ActivityType } from "@/db/schema";
import { ACTIVITY_TYPES, TYPE_ORDER, advantage, formatGap, formatWithUnit } from "@/lib/activities";
import type { ActivityView } from "@/lib/data";
import { formatShortDate } from "@/lib/week";
import { ZoneMap, type Pin } from "./zone-map";
import { Crown } from "./crown";

type Status = "all" | "lead" | "chase" | "empty";

export function Board({
  views,
  meId,
  aside,
  initialStatus = "all",
}: {
  views: ActivityView[];
  meId: number | null;
  aside: React.ReactNode;
  initialStatus?: Status;
}) {
  const router = useRouter();
  const [type, setType] = useState<ActivityType>("drift");
  const [status, setStatus] = useState<Status>(meId || initialStatus === "empty" ? initialStatus : "all");
  const [query, setQuery] = useState("");
  const [hover, setHover] = useState<number | null>(null);

  const ofType = useMemo(() => views.filter((v) => v.type === type), [views, type]);

  const rows = useMemo(() => {
    const q = normalize(query);
    const list = ofType.filter((v) => {
      if (q && !normalize(`${v.nameFr} ${v.nameEn} ${v.region}`).includes(q)) return false;
      const leader = v.standings[0]?.player.id;
      if (status === "empty") return v.standings.length === 0;
      if (status === "lead") return leader === meId;
      if (status === "chase")
        return meId !== null && leader !== undefined && leader !== meId && v.standings.some((s) => s.player.id === meId);
      return true;
    });
    // À reprendre : de la plus proche du leader à la plus lointaine
    if (status === "chase" && meId) {
      const pct = (v: ActivityView) => {
        const lead = v.standings[0].best.value;
        const mine = v.standings.find((s) => s.player.id === meId)?.best.value;
        return mine === undefined ? Infinity : Math.abs(lead - mine) / Math.abs(lead || 1);
      };
      return [...list].sort((a, b) => pct(a) - pct(b));
    }
    return list;
  }, [ofType, query, status, meId]);

  const visible = new Set(rows.map((r) => r.id));
  const pins: Pin[] = ofType
    .filter((v) => v.x !== null && v.y !== null)
    .map((v) => {
      const lead = v.standings[0];
      return {
        id: v.id,
        slug: v.slug,
        x: v.x!,
        y: v.y!,
        color: lead?.player.color ?? null,
        title: v.nameFr,
        detail: lead
          ? `${lead.player.name} · ${formatWithUnit(v.type, lead.best.value)}`
          : "Pas encore de record",
        dim: !visible.has(v.id),
      };
    });
  const unplaced = ofType.length - pins.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        <div className="relative overflow-hidden rounded-2xl hairline bg-ground">
          <ZoneMap
            pins={pins}
            activeId={hover}
            onSelect={(p) => router.push(`/zones/${p.slug}`)}
            className="h-[min(68vh,640px)] w-full"
          />
          {unplaced > 0 && (
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-card/90 px-3 py-1.5 text-[13px] text-ink-2 hairline">
              {unplaced} sur {ofType.length} pas encore placées
              {meId ? (
                <Link href="/carte/placer" className="pointer-events-auto ml-2 text-ink underline-offset-4 hover:underline">
                  Placer
                </Link>
              ) : null}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-1 gap-y-2 border-b border-line">
          {TYPE_ORDER.map((t) => {
            const count = views.filter((v) => v.type === t).length;
            const active = t === type;
            return (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`-mb-px flex h-10 items-center gap-2 border-b-2 px-3 transition-colors ${
                  active ? "border-sodium text-ink" : "border-transparent text-ink-2 hover:text-ink"
                }`}
              >
                {ACTIVITY_TYPES[t].plural}
                <span className="num text-[12px] text-ink-3">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex h-9 w-full items-center gap-2 rounded-lg bg-card px-3 hairline sm:w-64">
            <Search size={16} strokeWidth={1.5} className="text-ink-3" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Chercher"
              className="w-full bg-transparent outline-none placeholder:text-ink-3"
            />
          </label>
          <div className="flex gap-1 rounded-lg bg-card p-1 hairline">
            {(
              [
                ["all", "Toutes"],
                ...(meId
                  ? ([
                      ["lead", "Je mène"],
                      ["chase", "À reprendre"],
                    ] as const)
                  : []),
                ["empty", "Sans record"],
              ] as [Status, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setStatus(k)}
                className={`h-7 rounded-md px-3 text-[13px] transition-colors ${
                  status === k ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <ActivityTable rows={rows} onHover={setHover} />
      </div>

      <aside className="flex flex-col gap-6">{aside}</aside>
    </div>
  );
}

function ActivityTable({
  rows,
  onHover,
}: {
  rows: ActivityView[];
  onHover: (id: number | null) => void;
}) {
  if (rows.length === 0)
    return <p className="mt-8 text-ink-2">Rien ne correspond à ce filtre</p>;

  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left">
        <thead className="text-[12px] text-ink-3">
          <tr>
            <th className="h-8 pr-4 font-normal">Activité</th>
            <th className="h-8 pr-4 font-normal">Région</th>
            <th className="h-8 pr-4 font-normal">En tête</th>
            <th className="h-8 pr-4 text-right font-normal">Record</th>
            <th className="h-8 pr-4 text-right font-normal">Écart au 2e</th>
            <th className="h-8 text-right font-normal">Dernier run</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => {
            const [first, second] = v.standings;
            return (
              <tr
                key={v.id}
                onMouseEnter={() => onHover(v.id)}
                onMouseLeave={() => onHover(null)}
                className="group"
              >
                <td className="h-11 border-t border-line pr-4">
                  <Link href={`/zones/${v.slug}`} className="block truncate text-ink group-hover:underline group-hover:underline-offset-4">
                    {v.nameFr}
                  </Link>
                </td>
                <td className="border-t border-line pr-4 text-ink-2">{v.region}</td>
                <td className="border-t border-line pr-4">
                  {first ? (
                    <span className="flex items-center gap-2">
                      <span className="h-3.5 w-[3px] rounded-full" style={{ background: first.player.color }} />
                      {first.player.name}
                      <Crown player={first.player} />
                    </span>
                  ) : (
                    <span className="text-ink-3">Libre</span>
                  )}
                </td>
                <td className="num border-t border-line pr-4 text-right">
                  {first ? formatWithUnit(v.type, first.best.value) : <span className="text-ink-3">—</span>}
                </td>
                <td className="num border-t border-line pr-4 text-right text-ink-2">
                  {first && second ? formatGap(v.type, advantage(v.type, first.best.value, second.best.value)) : ""}
                </td>
                <td className="num border-t border-line text-right text-[13px] text-ink-3">
                  {v.lastAt ? formatShortDate(v.lastAt) : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
