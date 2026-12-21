"use client";

import { useActionState, useState } from "react";
import { Car, Check, Copy, MapPin, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { setWeekPerk, type FormState } from "@/app/actions";
import type { PerkKind } from "@/db/schema";
import type { PublicPlayer } from "@/lib/data";
import { Crown } from "./crown";

export type PerkView = { kind: PerkKind; car: string | null; tuneCode: string | null; zoneName: string | null };
export type ZoneChoice = { id: number; name: string; region: string; drawn: boolean };

const PERKS: { kind: PerkKind; label: string; short: string; hint: string; icon: LucideIcon }[] = [
  { kind: "car", label: "Voiture imposée", short: "Voiture", hint: "Tout le monde roule avec la voiture que tu choisis.", icon: Car },
  { kind: "tune", label: "Réglages imposés", short: "Réglages", hint: "Même voiture, mêmes réglages : seul le pilotage compte.", icon: SlidersHorizontal },
  { kind: "zone", label: "Choix de la zone", short: "Zone", hint: "Tu remplaces la zone tirée au sort par une des trois proposées.", icon: MapPin },
];

/** Privilège du vainqueur de la semaine dernière : il en choisit un seul pour le défi de cette semaine */
export function ChampionPerk({
  champion,
  perk,
  isChampion,
  locked,
  zones,
  currentZoneId,
  runsThisWeek,
}: {
  champion: PublicPlayer;
  perk: PerkView | null;
  isChampion: boolean;
  locked: boolean;
  zones: ZoneChoice[];
  currentZoneId: number;
  runsThisWeek: number;
}) {
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<PerkKind>(perk?.kind ?? "car");
  const [zoneId, setZoneId] = useState(currentZoneId);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await setWeekPerk(prev, fd);
    if (res?.ok) setEditing(false);
    return res;
  }, undefined);

  const showForm = isChampion && (!perk || editing);
  const meta = perk ? PERKS.find((p) => p.kind === perk.kind)! : null;
  const Icon = meta?.icon ?? Car;

  return (
    <div id="privilege" className="mt-6 scroll-mt-24 rounded-xl bg-raised px-4 py-3">
      {perk && meta && !editing ? (
        <div className="flex items-start gap-3">
          <Icon size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-sodium" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-ink-3">{meta.label}</p>
            <p className="text-[18px] leading-6 font-medium">{perk.kind === "zone" ? perk.zoneName : perk.car}</p>
            {perk.kind === "tune" && perk.tuneCode && <TuneCode code={perk.tuneCode} />}
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-2">
              Privilège de <span style={{ color: champion.color }}>{champion.name}</span>
              <Crown player={champion} size={12} />, vainqueur de la semaine dernière
            </p>
            {isChampion &&
              (locked ? (
                <p className="mt-2 text-[12px] text-ink-3">Quelqu&apos;un a déjà roulé depuis ton choix : il ne change plus cette semaine.</p>
              ) : (
                <button onClick={() => setEditing(true)} className="mt-2 text-[13px] text-ink-2 underline-offset-4 hover:text-ink hover:underline">
                  Changer de privilège
                </button>
              ))}
          </div>
        </div>
      ) : isChampion ? (
        <div>
          <p className="flex items-center gap-2 text-[16px] font-medium">
            <Crown player={champion} size={16} />
            Tu as gagné la semaine dernière
          </p>
          <p className="text-[13px] text-ink-2">Choisis ton privilège pour ce défi. Un seul.</p>
        </div>
      ) : (
        <div className="flex items-start gap-3">
          <Crown player={champion} size={18} className="mt-0.5" />
          <div>
            <p className="text-[16px]">
              <span style={{ color: champion.color }}>{champion.name}</span> choisit son privilège
            </p>
            <p className="text-[13px] text-ink-2">Voiture imposée, réglages imposés ou choix de la zone. Voiture libre en attendant.</p>
          </div>
        </div>
      )}

      {showForm && (
        <form action={action} className="mt-3">
          <input type="hidden" name="kind" value={kind} />
          <div role="radiogroup" aria-label="Privilège" className="grid grid-cols-3 gap-2">
            {PERKS.map((p) => {
              const on = kind === p.kind;
              return (
                <button
                  key={p.kind}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setKind(p.kind)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[14px] transition-colors ${
                    on ? "bg-card text-ink ring-1 ring-sodium" : "text-ink-2 hairline hover:bg-card hover:text-ink"
                  }`}
                >
                  <p.icon size={16} strokeWidth={1.5} className={on ? "text-sodium" : ""} />
                  {p.short}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-ink-3">{PERKS.find((p) => p.kind === kind)!.hint}</p>

          {(kind === "car" || kind === "tune") && (
            <div className="mt-3 flex flex-col gap-2">
              <input
                key={kind}
                name="car"
                required
                maxLength={60}
                defaultValue={perk?.car ?? ""}
                placeholder="Voiture, ex. Nissan Silvia Spec-R 2000"
                aria-label="Voiture"
                className={field}
              />
              {kind === "tune" && (
                <input
                  name="tuneCode"
                  required
                  inputMode="numeric"
                  maxLength={15}
                  defaultValue={perk?.tuneCode ?? ""}
                  placeholder="Code de partage, ex. 123 456 789"
                  aria-label="Code de partage des réglages"
                  className={field}
                />
              )}
            </div>
          )}

          {kind === "zone" && (
            <>
              <input type="hidden" name="activityId" value={zoneId} />
              <div role="radiogroup" aria-label="Zone du défi" className="mt-3 flex flex-col gap-2">
                {zones.map((z) => {
                  const on = zoneId === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setZoneId(z.id)}
                      className={`flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition-colors ${
                        on ? "bg-card ring-1 ring-sodium" : "hairline hover:bg-card"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate">{z.name}</span>
                        <span className="text-[12px] text-ink-3">{z.region}{z.drawn ? " · tirée au sort" : ""}</span>
                      </span>
                      {on && <Check size={16} strokeWidth={1.75} className="shrink-0 text-sodium" />}
                    </button>
                  );
                })}
              </div>
              {zoneId !== currentZoneId && runsThisWeek > 0 && (
                <p className="mt-2 text-[12px] text-ink-3">
                  {runsThisWeek > 1 ? `Les ${runsThisWeek} runs déjà posés` : "Le run déjà posé"} cette semaine sur la zone actuelle ne
                  {runsThisWeek > 1 ? " compteront" : " comptera"} plus pour le défi.
                </p>
              )}
            </>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button disabled={pending} className="press h-10 rounded-lg bg-ink px-4 font-medium text-ground hover:bg-white disabled:opacity-60">
              {pending ? "Enregistrement…" : "Valider ce privilège"}
            </button>
            {editing && (
              <button type="button" onClick={() => setEditing(false)} className="h-10 px-2 text-ink-2 hover:text-ink">
                Annuler
              </button>
            )}
          </div>
          <p className="mt-2 text-[12px] text-ink-3">Modifiable tant que personne n&apos;a roulé depuis ton choix.</p>
        </form>
      )}
      {state?.error && <p className="mt-2 text-[13px] text-bad">{state.error}</p>}
    </div>
  );
}

const field =
  "h-10 w-full min-w-0 rounded-lg bg-card px-3 hairline placeholder:text-ink-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-sodium";

/** Code de partage des réglages, à recopier dans le jeu */
function TuneCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const pretty = code.replace(/(\d{3})(?=\d)/g, "$1 ");
  return (
    <p className="mt-1 flex items-center gap-2 text-[13px] text-ink-2">
      Code de partage <span className="num text-[15px] text-ink">{pretty}</span>
      <button
        onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}
        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-ink-3 transition-colors hover:bg-card hover:text-ink"
      >
        {copied ? <Check size={14} strokeWidth={1.75} /> : <Copy size={14} strokeWidth={1.5} />}
        {copied ? "Copié" : "Copier"}
      </button>
    </p>
  );
}
