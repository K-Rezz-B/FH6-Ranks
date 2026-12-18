"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import type { ActivityType } from "@/db/schema";
import { addRecord } from "@/app/actions";
import { ACTIVITY_TYPES, TYPE_ORDER, advantage, formatGap, formatWithUnit, parseValue } from "@/lib/activities";
import { parseYoutube } from "@/lib/youtube";

export type Choice = {
  id: number;
  slug: string;
  type: ActivityType;
  name: string;
  region: string;
  leader: { name: string; value: number } | null;
  mine: number | null;
};

const field = "h-11 w-full rounded-lg bg-card px-3 outline-none hairline transition-colors focus:border-line-strong";

export function RecordForm({
  choices,
  initialSlug,
  today,
}: {
  choices: Choice[];
  initialSlug: string | null;
  today: string;
}) {
  const [state, action, pending] = useActionState(addRecord, undefined);
  const [activityId, setActivityId] = useState<number | "">(
    choices.find((c) => c.slug === initialSlug)?.id ?? "",
  );
  const [raw, setRaw] = useState("");
  const [youtube, setYoutube] = useState("");
  const [uploading, setUploading] = useState(false);
  const choice = choices.find((c) => c.id === activityId) ?? null;
  const cfg = choice ? ACTIVITY_TYPES[choice.type] : null;
  const value = choice ? parseValue(choice.type, raw) : null;

  return (
    <form action={action} className="mt-8 flex flex-col gap-6">
      <div>
        <label htmlFor="activityId" className="mb-2 block text-ink-2">
          Activité
        </label>
        <select
          id="activityId"
          name="activityId"
          required
          value={activityId}
          onChange={(e) => setActivityId(e.target.value ? Number(e.target.value) : "")}
          className={`${field} appearance-none`}
        >
          <option value="">Choisir une zone</option>
          {TYPE_ORDER.map((t) => (
            <optgroup key={t} label={ACTIVITY_TYPES[t].plural}>
              {choices
                .filter((c) => c.type === t)
                .sort((a, b) => a.name.localeCompare(b.name, "fr"))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.region}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        {choice && (
          <p className="mt-2 text-[13px] text-ink-3">
            {choice.leader
              ? `Record actuel : ${formatWithUnit(choice.type, choice.leader.value)} par ${choice.leader.name}`
              : "Personne n'a encore de record ici"}
            {choice.mine !== null && ` · ton meilleur : ${formatWithUnit(choice.type, choice.mine)}`}
          </p>
        )}
      </div>

      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <label htmlFor="value" className="mb-2 block text-ink-2">
            {choice?.type === "trailblazer" ? "Temps" : "Score"}
          </label>
          <div className="relative">
            <input
              id="value"
              name="value"
              required
              inputMode={choice?.type === "trailblazer" ? "text" : "decimal"}
              autoComplete="off"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={cfg?.inputHint ?? "178180"}
              className={`${field} num pr-14 text-[18px]`}
            />
            {cfg?.unit && (
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3">{cfg.unit}</span>
            )}
          </div>
          <Delta choice={choice} value={value} raw={raw} />
        </div>
        <div>
          <label htmlFor="achievedOn" className="mb-2 block text-ink-2">
            Date
          </label>
          <input id="achievedOn" name="achievedOn" type="date" max={today} defaultValue={today} className={`${field} num`} />
        </div>
      </div>

      <div>
        <label htmlFor="youtubeUrl" className="mb-2 block text-ink-2">
          Vidéo YouTube <span className="text-ink-3">facultatif</span>
        </label>
        <input
          id="youtubeUrl"
          name="youtubeUrl"
          type="url"
          value={youtube}
          onChange={(e) => setYoutube(e.target.value)}
          placeholder="https://youtu.be/…"
          className={field}
        />
        <p className="mt-2 text-[13px] text-ink-3">
          {youtube && !parseYoutube(youtube)
            ? "Ce lien n'est pas reconnu comme une vidéo YouTube"
            : "Ajoute ?t=95 au lien pour démarrer pile au début du run"}
        </p>
      </div>

      <ProofField onUploading={setUploading} />

      {state?.error && <p className="text-bad">{state.error}</p>}

      <div className="flex items-center gap-4 border-t border-line pt-6">
        <button
          disabled={pending || uploading}
          className="press h-11 rounded-lg bg-ink px-5 font-medium text-ground hover:bg-white disabled:opacity-60"
        >
          {pending ? "Enregistrement…" : uploading ? "Envoi de la capture…" : "Enregistrer le record"}
        </button>
      </div>
    </form>
  );
}

function Delta({ choice, value, raw }: { choice: Choice | null; value: number | null; raw: string }) {
  if (!choice || !raw) return null;
  if (value === null)
    return <p className="mt-2 text-[13px] text-bad">Format attendu : {ACTIVITY_TYPES[choice.type].inputHint}</p>;
  const parts: string[] = [];
  if (choice.leader) {
    const gap = advantage(choice.type, value, choice.leader.value);
    parts.push(
      gap > 0
        ? `${formatGap(choice.type, gap)} devant ${choice.leader.name}`
        : `${formatGap(choice.type, gap)} sur le record`,
    );
  }
  if (choice.mine !== null)
    parts.push(`${formatGap(choice.type, advantage(choice.type, value, choice.mine))} sur ton meilleur`);
  return (
    <p className="num mt-2 text-[13px] text-ink-2">{parts.join(" · ") || formatWithUnit(choice.type, value)}</p>
  );
}

/** Capture du classement : clic, glisser-déposer ou Ctrl+V */
function ProofField({ onUploading }: { onUploading: (v: boolean) => void }) {
  const [url, setUrl] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const input = useRef<HTMLInputElement>(null);
  const sendRef = useRef<(f: File) => void>(() => {});

  const send = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setStatus("uploading");
    onUploading(true);
    setPreview(URL.createObjectURL(file));
    try {
      const webp = await toWebp(file);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "content-type": "image/webp" },
        body: webp,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "envoi");
      setUrl(json.url);
      setStatus("idle");
    } catch {
      setStatus("error");
      setUrl("");
    } finally {
      onUploading(false);
    }
  };
  sendRef.current = (f) => void send(f);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) {
        e.preventDefault();
        sendRef.current(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const clear = () => {
    setPreview(null);
    setUrl("");
    setStatus("idle");
  };

  return (
    <div>
      <span className="mb-2 block text-ink-2">
        Capture du classement <span className="text-ink-3">facultatif</span>
      </span>
      <input type="hidden" name="proofUrl" value={url} />
      {preview ? (
        <div className="overflow-hidden rounded-xl bg-card hairline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Aperçu de la capture"
            className={`w-full transition-opacity ${status === "uploading" ? "opacity-50" : ""}`}
          />
          <div className="flex items-center justify-between px-4 py-2 text-[13px]">
            <span className={status === "error" ? "text-bad" : "text-ink-3"}>
              {status === "uploading" ? "Envoi…" : status === "error" ? "L'envoi a échoué, réessaie" : "Capture prête"}
            </span>
            <button type="button" onClick={clear} className="flex items-center gap-1 text-ink-2 hover:text-ink">
              <X size={16} strokeWidth={1.5} />
              Retirer
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) void send(f);
          }}
          className="flex h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-ink-2 transition-colors hover:border-ink-3 hover:text-ink"
        >
          <ImagePlus size={18} strokeWidth={1.5} />
          <span>
            Dépose la capture, clique, ou colle-la avec{" "}
            <kbd className="num rounded bg-raised px-1.5 py-0.5 text-[12px] hairline">Ctrl</kbd>{" "}
            <kbd className="num rounded bg-raised px-1.5 py-0.5 text-[12px] hairline">V</kbd>
          </span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void send(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

async function toWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("conversion"))), "image/webp", 0.86),
  );
}
