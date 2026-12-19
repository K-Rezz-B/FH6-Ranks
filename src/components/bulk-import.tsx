"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import type { ActivityType } from "@/db/schema";
import { addRecordsBulk, type BulkResult } from "@/app/actions";
import { ACTIVITY_TYPES, TYPE_ORDER, advantage, formatGap, formatValue, parseValue } from "@/lib/activities";
import { fileDate, isJxr, uploadCapture } from "@/lib/upload-capture";
import type { Choice, FormPlayer } from "./record-form";

type Row = { playerId: number; raw: string };

type Item = {
  key: string;
  file: File;
  preview: string;
  reading: string | null;
  note: string | null;
  uploading: boolean;
  proofUrl: string;
  activityId: number | "";
  date: string;
  rows: Row[];
  error: string | null;
};

const field = "h-10 rounded-lg bg-page px-3 outline-none hairline transition-colors focus:border-line-strong";

export function BulkImport({
  choices,
  players,
  bests,
  today,
}: {
  choices: Choice[];
  players: FormPlayer[];
  bests: Record<number, Record<number, number>>;
  today: string;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [result, setResult] = useState<BulkResult | null>(null);
  const [saving, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const addRef = useRef<(files: File[]) => void>(() => {});

  const patch = (key: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...p } : it)));

  const add = (files: File[]) => {
    const bad = files.filter(isJxr).map((f) => f.name);
    setRejected(bad);
    const fresh: Item[] = files
      .filter((f) => !isJxr(f) && f.type.startsWith("image/"))
      .map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        preview: URL.createObjectURL(file),
        reading: "En attente",
        note: null,
        uploading: true,
        proofUrl: "",
        activityId: "",
        date: fileDate(file, today),
        rows: [],
        error: null,
      }));
    if (!fresh.length) return;
    setResult(null);
    setItems((list) => [...list, ...fresh]);

    for (const it of fresh) {
      // Envoi des captures en parallèle
      uploadCapture(it.file)
        .then((url) => patch(it.key, { proofUrl: url, uploading: false }))
        .catch(() => patch(it.key, { uploading: false, error: "La capture n'a pas pu être envoyée" }));
      // Lecture une par une : un seul lecteur de texte pour toute la page
      queue.current = queue.current.then(async () => {
        try {
          const { readCapture } = await import("@/lib/capture-reader");
          const res = await readCapture(
            it.file,
            choices.map((c) => ({ id: c.id, type: c.type, name: c.name })),
            players.map((p) => ({ id: p.id, name: p.name })),
            (step) => patch(it.key, { reading: step }),
          );
          const zone = choices.find((c) => c.id === res.activityId);
          const type = zone?.type ?? res.type;
          patch(it.key, {
            reading: null,
            activityId: zone?.id ?? "",
            rows: res.rows.map((r) => ({ playerId: r.playerId, raw: type ? formatValue(type, r.value) : String(r.value) })),
            note: zone
              ? null
              : res.titleName
                ? `Zone « ${res.titleName} » introuvable, choisis-la`
                : "Zone non indiquée sur la capture, choisis-la",
          });
        } catch {
          patch(it.key, { reading: null, note: "La lecture a échoué, remplis à la main" });
        }
      });
    }
  };
  addRef.current = add;

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) {
        e.preventDefault();
        addRef.current(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const ready = items.filter((it) => !it.reading && !it.uploading && it.activityId !== "" && validRows(it).length > 0);
  const busy = items.some((it) => it.reading || it.uploading);
  const scoreCount = ready.reduce((n, it) => n + validRows(it).length, 0);

  /** Scores lisibles et absents de la base */
  function validRows(it: Item) {
    const zone = choices.find((c) => c.id === it.activityId);
    if (!zone) return [];
    return it.rows.filter((r) => {
      const v = parseValue(zone.type, r.raw);
      return v !== null && bests[zone.id]?.[r.playerId] !== v;
    });
  }
  const nothingNew = items.filter((it) => !it.reading && it.activityId !== "" && it.rows.length > 0 && validRows(it).length === 0);

  const save = () =>
    start(async () => {
      const res = await addRecordsBulk(
        ready.map((it) => ({
          key: it.key,
          activityId: Number(it.activityId),
          achievedOn: it.date,
          proofUrl: it.proofUrl,
          rows: validRows(it).map((r) => ({ playerId: r.playerId, value: r.raw })),
        })),
      );
      setResult(res);
      const done = new Set(res.items.filter((r) => !r.error).map((r) => r.key));
      setItems((list) => list.filter((it) => !done.has(it.key)));
    });

  return (
    <div className="mt-8 flex flex-col gap-6">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add([...e.dataTransfer.files]);
        }}
        className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong text-ink-2 transition-colors hover:border-ink-3 hover:text-ink"
      >
        <ImagePlus size={20} strokeWidth={1.5} />
        <span className="text-[16px] text-ink">Dépose toutes tes captures d'un coup</span>
        <span className="text-[13px]">ou clique pour les choisir, ou colle-les une par une avec Ctrl V</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {rejected.length > 0 && (
        <p className="text-[13px] text-bad">
          Ignorées, format HDR (.jxr) illisible par le navigateur : {rejected.join(", ")}
        </p>
      )}

      {result && <Summary result={result} />}

      {items.length > 0 && (
        <ul className="flex flex-col gap-4">
          {items.map((it) => (
            <CaptureCard
              key={it.key}
              item={it}
              choices={choices}
              players={players}
              bests={bests}
              today={today}
              onChange={(p) => patch(it.key, p)}
              onRemove={() => setItems((list) => list.filter((x) => x.key !== it.key))}
            />
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-4 border-t border-line bg-page/95 px-4 py-4 backdrop-blur-sm">
          <button
            onClick={save}
            disabled={saving || busy || ready.length === 0}
            className="press h-11 rounded-lg bg-ink px-5 font-medium text-ground hover:bg-white disabled:opacity-60"
          >
            {saving
              ? "Enregistrement…"
              : `Enregistrer ${scoreCount} score${scoreCount > 1 ? "s" : ""} (${ready.length} capture${ready.length > 1 ? "s" : ""})`}
          </button>
          <span className="text-[13px] text-ink-3">
            {busy
              ? "Lecture en cours…"
              : nothingNew.length > 0 && nothingNew.length === items.length - ready.length
                ? `${nothingNew.length} capture${nothingNew.length > 1 ? "s" : ""} sans nouveau score, tu peux ${nothingNew.length > 1 ? "les" : "la"} retirer`
                : items.length > ready.length
                ? `${items.length - ready.length} capture${items.length - ready.length > 1 ? "s" : ""} à compléter, elle${items.length - ready.length > 1 ? "s restent" : " reste"} ici`
                : "Les scores déjà en base seront ignorés"}
          </span>
        </div>
      )}
    </div>
  );
}

function CaptureCard({
  item,
  choices,
  players,
  bests,
  today,
  onChange,
  onRemove,
}: {
  item: Item;
  choices: Choice[];
  players: FormPlayer[];
  bests: Record<number, Record<number, number>>;
  today: string;
  onChange: (p: Partial<Item>) => void;
  onRemove: () => void;
}) {
  const zone = choices.find((c) => c.id === item.activityId) ?? null;
  const type: ActivityType | null = zone?.type ?? null;
  const byId = new Map(players.map((p) => [p.id, p]));
  const missingZone = !item.reading && !zone;

  return (
    <li className={`overflow-hidden rounded-2xl bg-card hairline ${missingZone ? "ring-1 ring-sodium/60" : ""}`}>
      <div className="grid gap-4 p-4 sm:grid-cols-[200px_minmax(0,1fr)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.preview} alt="" className="max-h-40 w-full rounded-lg bg-page object-contain" />
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-start gap-2">
            <select
              value={item.activityId}
              onChange={(e) => onChange({ activityId: e.target.value ? Number(e.target.value) : "" })}
              aria-label="Activité"
              className={`${field} min-w-0 flex-1 appearance-none`}
            >
              <option value="">Choisir une zone</option>
              {TYPE_ORDER.map((t) => (
                <optgroup key={t} label={ACTIVITY_TYPES[t].plural}>
                  {choices
                    .filter((c) => c.type === t)
                    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <input
              type="date"
              max={today}
              value={item.date}
              onChange={(e) => onChange({ date: e.target.value })}
              aria-label="Date de la capture"
              className={`${field} num w-40 shrink-0`}
            />
            <button
              type="button"
              onClick={onRemove}
              aria-label="Retirer cette capture"
              className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-raised hover:text-ink"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          {item.reading ? (
            <p className="flex items-center gap-2 text-[13px] text-ink-2">
              <Loader2 size={16} strokeWidth={1.5} className="animate-spin" />
              {item.reading}
            </p>
          ) : (
            <>
              {(item.note || item.error) && (
                <p className={`text-[13px] ${item.error ? "text-bad" : "text-sodium"}`}>{item.error ?? item.note}</p>
              )}
              <ul className="flex flex-col gap-1.5">
                {item.rows.map((r, i) => {
                  const p = byId.get(r.playerId);
                  const value = type ? parseValue(type, r.raw) : null;
                  const best = zone ? bests[zone.id]?.[r.playerId] : undefined;
                  return (
                    <li key={r.playerId} className="flex items-center gap-3">
                      <span className="h-4 w-[3px] shrink-0 rounded-full" style={{ background: p?.color }} />
                      <span className="min-w-0 flex-1 truncate">{p?.name}</span>
                      <span className="hidden text-[12px] text-ink-3 tabular-nums sm:inline">
                        {type && value !== null
                          ? best === undefined
                            ? "premier score"
                            : best === value
                              ? "déjà en base"
                              : `${formatGap(type, advantage(type, value, best))} sur son record`
                          : type && r.raw
                            ? "illisible"
                            : ""}
                      </span>
                      <input
                        aria-label={`Score de ${p?.name}`}
                        value={r.raw}
                        onChange={(e) => onChange({ rows: item.rows.map((x, j) => (j === i ? { ...x, raw: e.target.value } : x)) })}
                        className={`${field} num w-36 shrink-0 text-right`}
                      />
                      <button
                        type="button"
                        onClick={() => onChange({ rows: item.rows.filter((_, j) => j !== i) })}
                        aria-label={`Retirer ${p?.name}`}
                        className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-raised hover:text-ink"
                      >
                        <X size={16} strokeWidth={1.5} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <AddPlayer
                players={players.filter((p) => !item.rows.some((r) => r.playerId === p.id))}
                onAdd={(id) => onChange({ rows: [...item.rows, { playerId: id, raw: "" }] })}
              />
            </>
          )}
        </div>
      </div>
    </li>
  );
}

function AddPlayer({ players, onAdd }: { players: FormPlayer[]; onAdd: (id: number) => void }) {
  if (players.length === 0) return null;
  return (
    <label className="relative inline-flex h-8 w-fit cursor-pointer items-center gap-2 rounded-lg px-1 text-[13px] text-ink-2 hover:text-ink">
      <Plus size={16} strokeWidth={1.5} />
      Ajouter un pilote
      <select
        value=""
        onChange={(e) => e.target.value && onAdd(Number(e.target.value))}
        className="absolute inset-0 opacity-0"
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

function Summary({ result }: { result: BulkResult }) {
  const ok = result.items.filter((r) => !r.error);
  const added = ok.reduce((n, r) => n + (r.added ?? 0), 0);
  const skipped = ok.reduce((n, r) => n + (r.skipped ?? 0), 0);
  const failed = result.items.filter((r) => r.error);
  return (
    <section className="rounded-2xl bg-card p-5 hairline">
      <p className="text-ink">
        {added} score{added > 1 ? "s" : ""} ajouté{added > 1 ? "s" : ""}
        {skipped > 0 && <span className="text-ink-3"> · {skipped} déjà en base</span>}
      </p>
      <ul className="mt-2 flex flex-col gap-1 text-[13px] text-ink-2">
        {ok.map((r) => (
          <li key={r.key}>
            <Link href={`/zones/${r.slug}`} className="hover:text-ink hover:underline hover:underline-offset-4">
              {r.zone}
            </Link>{" "}
            <span className="text-ink-3">
              {r.added} ajouté{(r.added ?? 0) > 1 ? "s" : ""}
              {r.skipped ? `, ${r.skipped} ignoré${r.skipped > 1 ? "s" : ""}` : ""}
            </span>
          </li>
        ))}
        {failed.map((r) => (
          <li key={r.key} className="text-bad">
            Une capture n'a pas été enregistrée : {r.error}
          </li>
        ))}
      </ul>
    </section>
  );
}
