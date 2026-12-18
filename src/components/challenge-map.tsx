"use client";

import type { Activity } from "@/db/schema";
import { ZoneMap } from "./zone-map";

/** Carte recentrée sur la zone du défi */
export function ChallengeMap({ zone, color }: { zone: Activity; color: string | null }) {
  if (zone.x === null || zone.y === null) {
    return (
      <div className="grid h-full min-h-[280px] place-items-center bg-ground px-6 text-center text-ink-2">
        <div>
          <p className="text-ink">Zone pas encore placée sur la carte</p>
          <p className="mt-1">Elle se trouve dans la région {zone.region}</p>
        </div>
      </div>
    );
  }
  return (
    <ZoneMap
      className="h-full min-h-[320px] w-full"
      pins={[{ id: zone.id, slug: zone.slug, x: zone.x, y: zone.y, color, title: zone.nameFr, detail: zone.region }]}
      activeId={zone.id}
      focus={{ x: zone.x, y: zone.y }}
    />
  );
}
