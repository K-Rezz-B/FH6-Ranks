"use client";

import { useState, useTransition } from "react";
import { Image as ImageIcon, Link2, Play, Trash2, X } from "lucide-react";
import type { ActivityType } from "@/db/schema";
import { deleteRecord, updateRecordVideo } from "@/app/actions";
import { advantage, formatGap } from "@/lib/activities";
import { formatDate } from "@/lib/week";
import { parseYoutube, youtubeEmbed, youtubeThumb } from "@/lib/youtube";
import { Value } from "./value";
import { Crown } from "./crown";

export type HistoryItem = {
  id: number;
  date: string;
  value: number;
  youtubeUrl: string | null;
  proofUrl: string | null;
  player: { id: number; name: string; color: string; championStreak?: number };
  tookFrom: string | null;
  leadGap: number | null;
  previous: number | null;
};

export function RunHistory({
  type,
  items,
  meId,
}: {
  type: ActivityType;
  items: HistoryItem[];
  meId: number | null;
}) {
  const [video, setVideo] = useState<number | null>(null);
  const [proof, setProof] = useState<string | null>(null);

  if (items.length === 0) return <p className="text-ink-3">Aucun run enregistré</p>;

  return (
    <>
      <ul className="overflow-hidden rounded-2xl bg-card hairline">
        {items.map((it) => {
          const yt = parseYoutube(it.youtubeUrl);
          const mine = it.player.id === meId;
          return (
            <li key={it.id} className="border-t border-line first:border-t-0">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 px-5 py-3 sm:grid-cols-[96px_minmax(0,200px)_128px_minmax(0,1fr)_auto]">
                <span className="text-[13px] text-ink-3 tabular-nums max-sm:order-2">{formatDate(it.date)}</span>
                <span className="flex items-center gap-2 truncate max-sm:order-1">
                  <span className="h-3.5 w-[3px] shrink-0 rounded-full" style={{ background: it.player.color }} />
                  {it.player.name}
                  <Crown player={it.player} />
                </span>
                <Value type={type} value={it.value} className="text-right max-sm:order-3 max-sm:text-left" />
                <span className="text-[13px] max-sm:order-5 max-sm:col-span-2">
                  {it.tookFrom ? (
                    <>
                      <span className="text-sodium">prend la tête</span>
                      {it.leadGap !== null && (
                        <span className="text-ink-2 tabular-nums">
                          {" "}
                          · {formatGap(type, it.leadGap)} sur {it.tookFrom}
                        </span>
                      )}
                    </>
                  ) : it.previous !== null ? (
                    <span className="text-ink-3 tabular-nums">
                      {formatGap(type, advantage(type, it.value, it.previous))} sur son record
                    </span>
                  ) : (
                    <span className="text-ink-3">premier run</span>
                  )}
                </span>
                <span className="flex items-center justify-end gap-1 max-sm:order-4">
                  {yt && (
                    <IconButton
                      label={video === it.id ? "Fermer la vidéo" : "Voir la vidéo"}
                      active={video === it.id}
                      onClick={() => setVideo(video === it.id ? null : it.id)}
                    >
                      <Play size={16} strokeWidth={1.5} />
                    </IconButton>
                  )}
                  {it.proofUrl && (
                    <IconButton label="Voir la capture" onClick={() => setProof(`/api/capture/${it.proofUrl}`)}>
                      <ImageIcon size={16} strokeWidth={1.5} />
                    </IconButton>
                  )}
                  {mine && <VideoLinkEditor id={it.id} current={it.youtubeUrl} />}
                  {mine && <DeleteButton id={it.id} />}
                </span>
              </div>
              {yt && video === it.id && (
                <div className="px-5 pb-5">
                  <div className="aspect-video w-full max-w-[880px] overflow-hidden rounded-xl bg-ground">
                    <iframe
                      src={youtubeEmbed(yt)}
                      title={`Run de ${it.player.name}`}
                      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                      className="size-full"
                    />
                  </div>
                </div>
              )}
              {yt && video !== it.id && (
                <button
                  onClick={() => setVideo(it.id)}
                  className="group mx-5 mb-4 flex items-center gap-3 rounded-lg text-left text-[13px] text-ink-2 hover:text-ink"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={youtubeThumb(yt.id)} alt="" className="h-12 w-[85px] rounded-md object-cover opacity-80 transition-opacity group-hover:opacity-100" />
                  Vidéo du run{yt.start ? ` à ${Math.floor(yt.start / 60)}:${String(yt.start % 60).padStart(2, "0")}` : ""}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {proof && (
        <div
          role="dialog"
          aria-label="Capture du record"
          onClick={() => setProof(null)}
          className="fixed inset-0 z-[2000] grid place-items-center bg-black/85 p-4 sm:p-10"
        >
          <button className="absolute top-4 right-4 grid size-10 place-items-center rounded-lg text-ink-2 hover:text-ink" aria-label="Fermer">
            <X size={20} strokeWidth={1.5} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={proof} alt="Capture du record" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </>
  );
}

function IconButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid size-8 place-items-center rounded-lg transition-colors ${
        active ? "bg-raised text-ink" : "text-ink-2 hover:bg-raised hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function VideoLinkEditor({ id, current }: { id: number; current: string | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <IconButton label={current ? "Changer le lien YouTube" : "Ajouter un lien YouTube"} onClick={() => setOpen(true)}>
        <Link2 size={16} strokeWidth={1.5} />
      </IconButton>
      {open && (
        <div className="fixed inset-0 z-[2000] grid place-items-center bg-black/70 p-4" onClick={() => setOpen(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await updateRecordVideo(id, value);
                if (res?.error) setError(res.error);
                else setOpen(false);
              });
            }}
            className="w-full max-w-md rounded-2xl bg-card p-5 hairline"
          >
            <label className="block text-ink-2" htmlFor={`yt-${id}`}>
              Lien YouTube du run
            </label>
            <input
              id={`yt-${id}`}
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="https://youtu.be/…"
              className="mt-2 h-10 w-full rounded-lg bg-raised px-3 outline-none hairline"
            />
            <p className="mt-2 text-[13px] text-ink-3">Ajoute ?t=95 au lien pour démarrer au bon moment</p>
            {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="h-9 px-3 text-ink-2 hover:text-ink">
                Annuler
              </button>
              <button disabled={pending} className="press h-9 rounded-lg bg-ink px-4 font-medium text-ground disabled:opacity-60">
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

function DeleteButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <IconButton
      label="Supprimer ce run"
      onClick={() => {
        if (!confirm("Supprimer ce run ? Il disparaîtra aussi de la courbe.")) return;
        start(() => deleteRecord(id));
      }}
    >
      <Trash2 size={16} strokeWidth={1.5} className={pending ? "opacity-40" : ""} />
    </IconButton>
  );
}
