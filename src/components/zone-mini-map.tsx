"use client";

import Link from "next/link";
import type { Activity } from "@/db/schema";
import { ZoneMap } from "./zone-map";

export function ZoneMiniMap({
  activity,
  color,
  canPlace,
}: {
  activity: Activity;
  color: string | null;
  canPlace: boolean;
}) {
  const placed = activity.x !== null && activity.y !== null;
  return (
    <section>
      <h2 className="mb-3 text-ink-2">Sur la carte</h2>
      <div className="relative overflow-hidden rounded-2xl bg-ground hairline">
        {placed ? (
          <ZoneMap
            className="h-[280px] w-full"
            pins={[
              {
                id: activity.id,
                slug: activity.slug,
                x: activity.x!,
                y: activity.y!,
                color,
                title: activity.nameFr,
                detail: activity.region,
              },
            ]}
            activeId={activity.id}
            focus={{ x: activity.x!, y: activity.y! }}
          />
        ) : (
          <div className="grid h-[280px] place-items-center px-6 text-center text-ink-2">
            <div>
              <p className="text-ink">Pas encore placée</p>
              <p className="mt-1">Elle se trouve dans la région {activity.region}</p>
              {canPlace && (
                <Link
                  href={`/carte/placer?zone=${activity.slug}`}
                  className="press mt-4 inline-flex h-9 items-center rounded-lg bg-raised px-4 text-ink hairline"
                >
                  La placer sur la carte
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
