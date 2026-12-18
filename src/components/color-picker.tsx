"use client";

import { useState } from "react";
import { PLAYER_COLORS } from "@/lib/colors";

/** Couleurs proposées plus une couleur libre. Les couleurs déjà prises sont signalées. */
export function ColorPicker({
  name,
  defaultValue,
  taken,
}: {
  name: string;
  defaultValue: string;
  taken: { color: string; by: string }[];
}) {
  const [value, setValue] = useState(defaultValue);
  const takenBy = (hex: string) => taken.find((t) => t.color.toLowerCase() === hex.toLowerCase())?.by;
  const clash = takenBy(value);

  return (
    <div>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-2">
        {PLAYER_COLORS.map((c) => {
          const by = takenBy(c.hex);
          const selected = value.toLowerCase() === c.hex;
          return (
            <button
              key={c.hex}
              type="button"
              onClick={() => setValue(c.hex)}
              title={by ? `${c.name}, déjà prise par ${by}` : c.name}
              aria-label={c.name}
              aria-pressed={selected}
              className={`grid size-9 place-items-center rounded-lg transition-colors ${
                selected ? "bg-raised ring-1 ring-ink" : "hover:bg-raised"
              }`}
            >
              <span
                className={`size-5 rounded-full ${by && !selected ? "opacity-30" : ""}`}
                style={{ background: c.hex }}
              />
            </button>
          );
        })}
        <label
          title="Couleur libre"
          className="relative grid size-9 cursor-pointer place-items-center rounded-lg hairline hover:bg-raised"
        >
          <span className="num text-[12px] text-ink-2">#</span>
          <input
            type="color"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <p className="mt-2 flex items-center gap-2 text-[13px] text-ink-3">
        <span className="size-2.5 rounded-full" style={{ background: value }} />
        <span className="num">{value}</span>
        {clash && <span className="text-sodium">déjà utilisée par {clash}</span>}
      </p>
    </div>
  );
}
