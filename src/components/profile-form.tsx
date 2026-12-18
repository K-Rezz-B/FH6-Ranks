"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { createInvite, updateProfile } from "@/app/actions";
import { ColorPicker } from "./color-picker";

const field = "h-11 w-full rounded-lg bg-card px-3 outline-none hairline focus:border-line-strong";

export function ProfileForm({
  name,
  color,
  taken,
}: {
  name: string;
  color: string;
  taken: { color: string; by: string }[];
}) {
  const [state, action, pending] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="flex flex-col gap-6">
      <div>
        <label htmlFor="name" className="mb-2 block text-ink-2">
          Pseudo <span className="text-ink-3">ton gamertag, tel qu'il apparaît dans le jeu</span>
        </label>
        <input id="name" name="name" required maxLength={32} defaultValue={name} className={field} />
      </div>
      <div>
        <span className="mb-2 block text-ink-2">Couleur</span>
        <ColorPicker name="color" defaultValue={color} taken={taken} />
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

/** Génère un lien d'invitation et le propose à la copie */
export function InviteLink() {
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!url)
    return (
      <div>
        <button
          onClick={() =>
            start(async () => {
              const res = await createInvite();
              if (res.url) setUrl(res.url);
              else setError(res.error ?? "Impossible de créer le lien");
            })
          }
          disabled={pending}
          className="press flex h-11 items-center gap-2 rounded-lg bg-raised px-5 hairline hover:bg-[#2a2a2d] disabled:opacity-60"
        >
          <Link2 size={16} strokeWidth={1.5} />
          {pending ? "Création…" : "Créer un lien d'invitation"}
        </button>
        {error && <p className="mt-2 text-bad">{error}</p>}
      </div>
    );

  return (
    <div>
      <div className="flex items-center gap-2">
        <input readOnly value={url} onFocus={(e) => e.target.select()} className={`${field} text-[13px] text-ink-2`} />
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          }}
          className="press flex h-11 shrink-0 items-center gap-2 rounded-lg bg-ink px-4 font-medium text-ground hover:bg-white"
        >
          {copied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.75} />}
          {copied ? "Copié" : "Copier"}
        </button>
      </div>
      <p className="mt-2 text-[13px] text-ink-3">Valable 7 jours, pour une seule personne. Envoie-le-lui sur Discord.</p>
    </div>
  );
}
