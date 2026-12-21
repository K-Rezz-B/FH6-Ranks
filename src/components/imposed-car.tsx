"use client";

import { useActionState, useState } from "react";
import { Car } from "lucide-react";
import { setWeekCar, type FormState } from "@/app/actions";
import type { PublicPlayer } from "@/lib/data";
import { Crown } from "./crown";

/** Voiture imposée par le vainqueur de la semaine dernière, et son formulaire s'il est connecté */
export function ImposedCar({
  champion,
  car,
  isChampion,
  locked,
}: {
  champion: PublicPlayer;
  car: string | null;
  isChampion: boolean;
  locked: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await setWeekCar(prev, fd);
    if (res?.ok) setEditing(false);
    return res;
  }, undefined);

  const showForm = isChampion && (!car || editing);

  return (
    <div id="voiture-imposee" className="mt-6 scroll-mt-24 rounded-xl bg-raised px-4 py-3">
      <div className="flex items-start gap-3">
        <Car size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-sodium" />
        <div className="min-w-0 flex-1">
          {car ? (
            <>
              <p className="text-[13px] text-ink-3">Voiture imposée</p>
              <p className="text-[18px] leading-6 font-medium">{car}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-ink-2">
                Choisie par <span style={{ color: champion.color }}>{champion.name}</span>
                <Crown player={champion} size={12} />, vainqueur de la semaine dernière
              </p>
            </>
          ) : isChampion ? (
            <>
              <p className="text-[16px] font-medium">Tu as gagné la semaine dernière</p>
              <p className="text-[13px] text-ink-2">Impose la voiture que tout le monde devra prendre pour ce défi.</p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-1.5 text-[16px]">
                <span style={{ color: champion.color }}>{champion.name}</span>
                <Crown player={champion} size={12} /> choisit la voiture imposée
              </p>
              <p className="text-[13px] text-ink-2">Voiture libre en attendant son choix.</p>
            </>
          )}

          {showForm && (
            <form action={action} className="mt-3 flex flex-wrap gap-2">
              <input
                name="car"
                required
                maxLength={60}
                defaultValue={car ?? ""}
                placeholder="Ex. Nissan Silvia Spec-R 2000"
                aria-label="Voiture imposée"
                className="h-10 min-w-0 flex-1 rounded-lg bg-card px-3 hairline placeholder:text-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-sodium"
              />
              <button
                disabled={pending}
                className="press h-10 rounded-lg bg-ink px-4 font-medium text-ground hover:bg-white disabled:opacity-60"
              >
                {pending ? "Enregistrement…" : "Imposer"}
              </button>
              {editing && (
                <button type="button" onClick={() => setEditing(false)} className="h-10 px-2 text-ink-2 hover:text-ink">
                  Annuler
                </button>
              )}
            </form>
          )}
          {state?.error && <p className="mt-2 text-[13px] text-bad">{state.error}</p>}
          {isChampion && car && !editing && (
            locked ? (
              <p className="mt-2 text-[12px] text-ink-3">Quelqu'un a déjà roulé avec : elle ne change plus cette semaine.</p>
            ) : (
              <button onClick={() => setEditing(true)} className="mt-2 text-[13px] text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                Changer de voiture
              </button>
            )
          )}
          {showForm && !car && (
            <p className="mt-2 text-[12px] text-ink-3">Modifiable tant que personne n'a roulé avec.</p>
          )}
        </div>
      </div>
    </div>
  );
}
