"use client";

import { useMemo, useState, useTransition } from "react";
import { Check } from "lucide-react";
import type { Activity, ActivityType } from "@/db/schema";
import { placeActivity } from "@/app/actions";
import { ACTIVITY_TYPES, TYPE_ORDER } from "@/lib/activities";
import { ZoneMap, type Pin } from "./zone-map";

export function Placer({ activities, initialSlug }: { activities: Activity[]; initialSlug: string | null }) {
  const initial = activities.find((a) => a.slug === initialSlug) ?? null;
  const [items, setItems] = useState(activities);
  const [type, setType] = useState<ActivityType>(initial?.type ?? "drift");
  const [selected, setSelected] = useState<number | null>(initial?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  const ofType = items.filter((a) => a.type === type);
  const current = items.find((a) => a.id === selected) ?? null;

  const save = (id: number, x: number | null, y: number | null) => {
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, x, y } : a)));
    setError(null);
    start(async () => {
      try {
        await placeActivity(id, x, y);
      } catch {
        setError("La position n'a pas été enregistrée, réessaie");
      }
    });
  };

  const pins: Pin[] = useMemo(
    () =>
      items
        .filter((a) => a.type === type && a.x !== null && a.y !== null)
        .map((a) => ({
          id: a.id,
          slug: a.slug,
          x: a.x!,
          y: a.y!,
          color: a.id === selected ? "#f2b84b" : "#a1a1a6",
          title: a.nameFr,
          detail: a.region,
        })),
    [items, type, selected],
  );

  const nextUnplaced = (after: number) => {
    const list = ofType.filter((a) => a.x === null && a.id !== after);
    return list[0]?.id ?? null;
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col">
        <select
          value={type}
          onChange={(e) => {
            setType(e.target.value as ActivityType);
            setSelected(null);
          }}
          className="h-10 rounded-lg bg-card px-3 outline-none hairline"
        >
          {TYPE_ORDER.map((t) => {
            const all = items.filter((a) => a.type === t);
            const placed = all.filter((a) => a.x !== null).length;
            return (
              <option key={t} value={t}>
                {ACTIVITY_TYPES[t].plural} · {placed}/{all.length} placées
              </option>
            );
          })}
        </select>
        <ul className="mt-3 flex max-h-[min(64vh,600px)] flex-col gap-0.5 overflow-y-auto">
          {ofType.map((a) => {
            const placed = a.x !== null;
            const active = a.id === selected;
            return (
              <li key={a.id}>
                <button
                  onClick={() => setSelected(a.id)}
                  className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left transition-colors ${
                    active ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  <span className="grid size-4 shrink-0 place-items-center">
                    {placed ? <Check size={16} strokeWidth={1.5} className="text-good" /> : <span className="size-1.5 rounded-full bg-ink-3" />}
                  </span>
                  <span className="truncate">{a.nameFr}</span>
                  <span className="ml-auto shrink-0 text-[12px] text-ink-3">{a.region}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="min-w-0">
        <div className="mb-3 flex h-9 items-center justify-between gap-4">
          <p className="truncate text-ink-2">
            {current ? (
              <>
                <span className="text-ink">{current.nameFr}</span> · {current.region} ·{" "}
                {current.x === null ? "clique sur la carte pour la poser" : "glisse l'épingle pour ajuster"}
              </>
            ) : (
              "Choisis une activité à gauche"
            )}
          </p>
          {current && current.x !== null && (
            <button onClick={() => save(current.id, null, null)} className="shrink-0 text-[13px] text-ink-2 hover:text-ink">
              Retirer de la carte
            </button>
          )}
        </div>
        <div className="overflow-hidden rounded-2xl bg-ground hairline">
          <ZoneMap
            pins={pins}
            activeId={selected}
            className="h-[min(72vh,720px)] w-full"
            onPlace={
              current && current.x === null
                ? (x, y) => {
                    save(current.id, x, y);
                    setSelected(nextUnplaced(current.id) ?? current.id);
                  }
                : undefined
            }
            onMove={(id, x, y) => save(id, x, y)}
            onSelect={(p) => setSelected(p.id)}
          />
        </div>
        {error && <p className="mt-3 text-bad">{error}</p>}
      </div>
    </div>
  );
}
