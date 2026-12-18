"use client";

import { useActionState, useState } from "react";
import { login } from "@/app/actions";
import type { PublicPlayer } from "@/lib/data";

export function LoginForm({ players, next }: { players: PublicPlayer[]; next: string }) {
  const [state, action, pending] = useActionState(login, undefined);
  const [playerId, setPlayerId] = useState<number | null>(players.length === 1 ? players[0].id : null);

  return (
    <form action={action} className="mt-8 flex flex-col gap-6">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="playerId" value={playerId ?? ""} />
      <fieldset>
        <legend className="mb-2 text-ink-2">Pilote</legend>
        <div className="flex flex-col gap-1 rounded-xl bg-card p-1 hairline">
          {players.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPlayerId(p.id)}
              aria-pressed={playerId === p.id}
              className={`flex h-10 items-center gap-3 rounded-lg px-3 text-left transition-colors ${
                playerId === p.id ? "bg-raised text-ink" : "text-ink-2 hover:text-ink"
              }`}
            >
              <span className="h-4 w-[3px] rounded-full" style={{ background: p.color }} />
              {p.name}
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="code" className="mb-2 block text-ink-2">
          Code
        </label>
        <input
          id="code"
          name="code"
          type="password"
          autoComplete="current-password"
          required
          className="h-11 w-full rounded-lg bg-card px-3 outline-none hairline focus:border-line-strong"
        />
      </div>
      {state?.error && <p className="text-bad">{state.error}</p>}
      <button
        disabled={pending || !playerId}
        className="press h-11 rounded-lg bg-ink font-medium text-ground hover:bg-white disabled:opacity-60"
      >
        {pending ? "Vérification…" : "Se connecter"}
      </button>
    </form>
  );
}
