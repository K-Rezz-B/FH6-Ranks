"use client";

import { useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { renameActivity } from "@/app/actions";

export function RenameActivity({ id, name }: { id: number; name: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        title="Corriger le nom pour coller au jeu"
        className="grid size-8 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-raised hover:text-ink"
      >
        <Pencil size={16} strokeWidth={1.5} />
      </button>
    );

  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await renameActivity(id, value);
          if (res?.error) setError(res.error);
          else setOpen(false);
        });
      }}
    >
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-9 w-72 rounded-lg bg-raised px-3 outline-none hairline focus:border-line-strong"
      />
      <button disabled={pending} className="press h-9 rounded-lg bg-ink px-3 font-medium text-ground disabled:opacity-60">
        Enregistrer
      </button>
      <button type="button" onClick={() => setOpen(false)} className="h-9 px-2 text-ink-2 hover:text-ink">
        Annuler
      </button>
      {error && <span className="text-[13px] text-bad">{error}</span>}
    </form>
  );
}
