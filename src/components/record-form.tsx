"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import type { ActivityType } from "@/db/schema";
import { addRecords } from "@/app/actions";
import { ACTIVITY_TYPES, TYPE_ORDER, advantage, formatGap, formatValue, formatWithUnit, parseValue } from "@/lib/activities";
import { parseYoutube } from "@/lib/youtube";

export type Choice = {
  id: number;
  slug: string;
  type: ActivityType;
  name: string;
  region: string;
  leader: { name: string; value: number } | null;
};

export type FormPlayer = { id: number; name: string; color: string };

type Row = { playerId: number; raw: string };

const field = "h-11 w-full rounded-lg bg-card px-3 outline-none hairline transition-colors focus:border-line-strong";

export function RecordForm({
  choices,
  players,
  bests,
  meId,
  initialSlug,
  today,
}: {
  choices: Choice[];
  players: FormPlayer[];
  /** Meilleur score de chaque pilote, par activité */
  bests: Record<number, Record<number, number>>;
  meId: number;
  initialSlug: string | null;
  today: string;
}) {
  const [state, action, pending] = useActionState(addRecords, undefined);
  const [activityId, setActivityId] = useState<number | "">(choices.find((c) => c.slug === initialSlug)?.id ?? "");
  const [rows, setRows] = useState<Row[]>([{ playerId: meId, raw: "" }]);
  const [date, setDate] = useState(today);
  const [youtube, setYoutube] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [reading, setReading] = useState<string | null>(null);
  const [readNote, setReadNote] = useState<string | null>(null);

  const choice = choices.find((c) => c.id === activityId) ?? null;
  const type = choice?.type ?? null;
  const cfg = type ? ACTIVITY_TYPES[type] : null;
  const byId = new Map(players.map((p) => [p.id, p]));

  const rowInfo = rows.map((r) => {
    const value = type ? parseValue(type, r.raw) : null;
    const best = choice ? bests[choice.id]?.[r.playerId] : undefined;
    const duplicate = value !== null && best === value;
    return { ...r, value, best, duplicate };
  });
  const toSave = rowInfo.filter((r) => r.value !== null && !r.duplicate);

  const onCapture = async (file: File) => {
    setReadNote(null);
    setReading("Lecture de la capture");
    // Fichier déposé : sa date de modification est celle de la capture
    if (file.lastModified && file.name) {
      const d = new Date(file.lastModified);
      const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      if (iso <= today) setDate(iso);
    }
    try {
      const { readCapture } = await import("@/lib/capture-reader");
      const res = await readCapture(
        file,
        choices.map((c) => ({ id: c.id, type: c.type, name: c.name })),
        players.map((p) => ({ id: p.id, name: p.name })),
        setReading,
      );
      const found = choices.find((c) => c.id === res.activityId);
      // Un titre lu mais non reconnu, ou d'un autre type : on vide la zone plutôt que de garder la mauvaise
      const keep = !found && !res.titleName && (!res.type || res.type === choice?.type);
      if (found) setActivityId(found.id);
      else if (!keep) setActivityId("");
      const t = found?.type ?? (keep ? choice?.type : res.type) ?? null;
      if (res.rows.length) {
        setRows(res.rows.map((r) => ({ playerId: r.playerId, raw: t ? formatValue(t, r.value) : String(r.value) })));
      }
      const notes: string[] = [];
      notes.push(
        found
          ? `Zone reconnue : ${found.name}`
          : res.titleName
            ? `Zone « ${res.titleName} » introuvable, choisis-la dans la liste`
            : keep && choice
              ? `Zone non indiquée sur la capture, ${choice.name} conservée`
              : "Zone non reconnue, choisis-la dans la liste",
      );
      notes.push(res.rows.length ? `${res.rows.length} score${res.rows.length > 1 ? "s" : ""} lu${res.rows.length > 1 ? "s" : ""}` : "Aucun score lu, tape-le à la main");
      setReadNote(notes.join(" · "));
    } catch {
      setReadNote("La lecture a échoué, remplis le formulaire à la main");
    } finally {
      setReading(null);
    }
  };

  return (
    <form action={action} className="mt-8 flex flex-col gap-8">
      <input type="hidden" name="rows" value={JSON.stringify(toSave.map((r) => ({ playerId: r.playerId, value: r.raw })))} />

      <ProofField
        onFile={onCapture}
        onUploaded={setProofUrl}
        onUploading={setUploading}
        reading={reading}
        note={readNote}
      />
      <input type="hidden" name="proofUrl" value={proofUrl} />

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
          </p>
        )}
      </div>

      <fieldset>
        <legend className="mb-2 text-ink-2">{type === "trailblazer" ? "Temps" : "Scores"}</legend>
        <ul className="flex flex-col gap-2">
          {rowInfo.map((r, i) => {
            const p = byId.get(r.playerId);
            return (
              <li key={r.playerId} className="rounded-xl bg-card px-4 py-3 hairline">
                <div className="flex items-center gap-3">
                  <span className="h-5 w-[3px] shrink-0 rounded-full" style={{ background: p?.color }} />
                  <span className="min-w-0 flex-1 truncate">{p?.name}</span>
                  <div className="relative w-44 shrink-0">
                    <input
                      aria-label={`Score de ${p?.name}`}
                      inputMode={type === "trailblazer" ? "text" : "decimal"}
                      autoComplete="off"
                      value={r.raw}
                      onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, raw: e.target.value } : x)))}
                      placeholder={cfg?.inputHint ?? "178180"}
                      className={`${field} num h-10 pr-12 text-right text-[16px]`}
                    />
                    {cfg?.unit && (
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-ink-3">
                        {cfg.unit}
                      </span>
                    )}
                  </div>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRows(rows.filter((_, j) => j !== i))}
                      aria-label={`Retirer ${p?.name}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-raised hover:text-ink"
                    >
                      <X size={16} strokeWidth={1.5} />
                    </button>
                  )}
                </div>
                <RowHint type={type} raw={r.raw} value={r.value} best={r.best} duplicate={r.duplicate} />
              </li>
            );
          })}
        </ul>
        <AddPlayer
          players={players.filter((p) => !rows.some((r) => r.playerId === p.id))}
          onAdd={(id) => setRows([...rows, { playerId: id, raw: "" }])}
        />
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-[200px_minmax(0,1fr)]">
        <div>
          <label htmlFor="achievedOn" className="mb-2 block text-ink-2">
            Date
          </label>
          <input
            id="achievedOn"
            name="achievedOn"
            type="date"
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${field} num`}
          />
        </div>
        <div>
          <label htmlFor="youtubeUrl" className="mb-2 block text-ink-2">
            Ta vidéo YouTube <span className="text-ink-3">facultatif</span>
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
              : "Rattachée à ton score. Ajoute ?t=95 pour démarrer pile au début du run"}
          </p>
        </div>
      </div>

      {state?.error && <p className="text-bad">{state.error}</p>}

      <div className="flex items-center gap-4 border-t border-line pt-6">
        <button
          disabled={pending || uploading || reading !== null || toSave.length === 0 || !choice}
          className="press h-11 rounded-lg bg-ink px-5 font-medium text-ground hover:bg-white disabled:opacity-60"
        >
          {pending
            ? "Enregistrement…"
            : uploading
              ? "Envoi de la capture…"
              : toSave.length > 1
                ? `Enregistrer ${toSave.length} scores`
                : "Enregistrer le score"}
        </button>
        {rowInfo.some((r) => r.duplicate) && (
          <span className="text-[13px] text-ink-3">Les scores déjà en base sont ignorés</span>
        )}
      </div>
    </form>
  );
}

function RowHint({
  type,
  raw,
  value,
  best,
  duplicate,
}: {
  type: ActivityType | null;
  raw: string;
  value: number | null;
  best: number | undefined;
  duplicate: boolean;
}) {
  if (!raw || !type) return null;
  if (value === null)
    return <p className="mt-1 pl-[15px] text-[13px] text-bad">Format attendu : {ACTIVITY_TYPES[type].inputHint}</p>;
  if (duplicate) return <p className="mt-1 pl-[15px] text-[13px] text-ink-3">Déjà enregistré, sera ignoré</p>;
  if (best === undefined) return <p className="mt-1 pl-[15px] text-[13px] text-ink-3">Premier score sur cette zone</p>;
  return (
    <p className="mt-1 pl-[15px] text-[13px] text-ink-2 tabular-nums">
      {formatGap(type, advantage(type, value, best))} sur son record
    </p>
  );
}

function AddPlayer({ players, onAdd }: { players: FormPlayer[]; onAdd: (id: number) => void }) {
  if (players.length === 0) return null;
  return (
    <label className="relative mt-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2 text-[13px] text-ink-2 hover:text-ink">
      <Plus size={16} strokeWidth={1.5} />
      Ajouter un pilote
      <select
        value=""
        onChange={(e) => e.target.value && onAdd(Number(e.target.value))}
        className="absolute opacity-0"
        aria-label="Ajouter un pilote"
      >
        <option value="" />
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Capture du classement : clic, glisser-déposer ou Ctrl+V. Lancée à la lecture et envoyée comme preuve. */
function ProofField({
  onFile,
  onUploaded,
  onUploading,
  reading,
  note,
}: {
  onFile: (f: File) => void;
  onUploaded: (url: string) => void;
  onUploading: (v: boolean) => void;
  reading: string | null;
  note: string | null;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const sendRef = useRef<(f: File) => void>(() => {});

  const send = async (file: File) => {
    setError(null);
    if (/\.jxr$/i.test(file.name) || file.type === "image/vnd.ms-photo") {
      setError("Les captures HDR (.jxr) ne sont pas lisibles par le navigateur. Colle plutôt la capture avec Ctrl+V, ou utilise la version PNG.");
      return;
    }
    if (!file.type.startsWith("image/")) return;
    setPreview(URL.createObjectURL(file));
    onFile(file);
    setStatus("uploading");
    onUploading(true);
    try {
      const webp = await toWebp(file);
      const res = await fetch("/api/upload", { method: "POST", headers: { "content-type": "image/webp" }, body: webp });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "envoi");
      onUploaded(json.url);
      setStatus("idle");
    } catch {
      setStatus("error");
      onUploaded("");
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
    setStatus("idle");
    onUploaded("");
  };

  return (
    <div>
      {preview ? (
        <div className="overflow-hidden rounded-xl bg-card hairline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Capture du classement" className="max-h-[320px] w-full object-contain" />
          <div className="flex items-center justify-between gap-4 border-t border-line px-4 py-3 text-[13px]">
            <span className={`flex items-center gap-2 ${status === "error" ? "text-bad" : "text-ink-2"}`}>
              {reading && <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />}
              {reading ?? (status === "error" ? "La capture n'a pas pu être envoyée, réessaie" : note ?? "Capture prête")}
            </span>
            <button type="button" onClick={clear} className="flex shrink-0 items-center gap-1 text-ink-2 hover:text-ink">
              <X size={16} strokeWidth={1.5} />
              Changer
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
          className="flex h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-ink-2 transition-colors hover:border-ink-3 hover:text-ink"
        >
          <ImagePlus size={20} strokeWidth={1.5} />
          <span className="text-[16px] text-ink">Dépose la capture du classement</span>
          <span className="text-[13px]">
            ou clique, ou colle-la avec{" "}
            <kbd className="num rounded bg-raised px-1.5 py-0.5 text-[12px] hairline">Ctrl</kbd>{" "}
            <kbd className="num rounded bg-raised px-1.5 py-0.5 text-[12px] hairline">V</kbd>
            . La zone et les scores se remplissent tout seuls.
          </span>
        </button>
      )}
      {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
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
