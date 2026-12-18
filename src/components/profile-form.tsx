"use client";

import { useActionState } from "react";
import { createPlayer, updateProfile } from "@/app/actions";
import { PLAYER_COLORS } from "@/lib/colors";
import { ColorPicker } from "./color-picker";

const field = "h-11 w-full rounded-lg bg-card px-3 outline-none hairline focus:border-line-strong";

export function ProfileForm({ color, taken }: { color: string; taken: { color: string; by: string }[] }) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="mt-8 flex flex-col gap-6">
      <div>
        <span className="mb-2 block text-ink-2">Couleur</span>
        <ColorPicker name="color" defaultValue={color} taken={taken} />
      </div>
      <div>
        <label htmlFor="code" className="mb-2 block text-ink-2">
          Nouveau code <span className="text-ink-3">laisse vide pour garder l'actuel</span>
        </label>
        <input id="code" name="code" type="password" autoComplete="new-password" minLength={6} className={field} />
      </div>
      {state?.error && <p className="text-bad">{state.error}</p>}
      {state?.ok && <p className="text-good">{state.ok}</p>}
      <div>
        <button disabled={pending} className="press h-11 rounded-lg bg-ink px-5 font-medium text-ground hover:bg-white disabled:opacity-60">
          Enregistrer
        </button>
      </div>
    </form>
  );
}

export function NewPlayerForm({ taken }: { taken: { color: string; by: string }[] }) {
  const [state, action, pending] = useActionState(createPlayer, undefined);
  const free = PLAYER_COLORS.find((c) => !taken.some((t) => t.color.toLowerCase() === c.hex))?.hex ?? PLAYER_COLORS[0].hex;
  return (
    <form action={action} className="flex flex-col gap-5">
      <div>
        <label htmlFor="name" className="mb-2 block text-ink-2">
          Pseudo
        </label>
        <input id="name" name="name" required maxLength={32} placeholder="Son gamertag" className={field} />
      </div>
      <div>
        <span className="mb-2 block text-ink-2">Couleur</span>
        <ColorPicker name="color" defaultValue={free} taken={taken} />
      </div>
      <div>
        <label htmlFor="new-code" className="mb-2 block text-ink-2">
          Code de départ
        </label>
        <input id="new-code" name="code" required minLength={6} autoComplete="off" className={field} />
        <p className="mt-2 text-[13px] text-ink-3">Donne-le-lui, il pourra le changer dans son profil</p>
      </div>
      {state?.error && <p className="text-bad">{state.error}</p>}
      {state?.ok && <p className="text-good">{state.ok}</p>}
      <div>
        <button disabled={pending} className="press h-11 rounded-lg bg-raised px-5 hairline hover:bg-[#2a2a2d] disabled:opacity-60">
          Ajouter ce pilote
        </button>
      </div>
    </form>
  );
}
