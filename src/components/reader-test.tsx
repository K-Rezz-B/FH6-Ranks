"use client";

import { useState } from "react";
import type { ReaderActivity, ReaderPlayer } from "@/lib/capture-reader";

/** Lit chaque image choisie et affiche le résultat (outil de développement) */
export function ReaderTest({ activities, players }: { activities: ReaderActivity[]; players: ReaderPlayer[] }) {
  const [lines, setLines] = useState<string[]>([]);
  const [step, setStep] = useState("");

  return (
    <div className="pt-10">
      <h1 className="text-[22px] font-medium">Test de lecture des captures</h1>
      <input
        id="files"
        type="file"
        multiple
        accept="image/*"
        className="mt-4"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          const { readCapture } = await import("@/lib/capture-reader");
          const out: string[] = [];
          for (const f of files) {
            const t0 = performance.now();
            const r = await readCapture(f, activities, players, setStep);
            const zone = activities.find((a) => a.id === r.activityId)?.name ?? `— (type ${r.type ?? "?"})`;
            const rows = r.rows.map((x) => `${players.find((p) => p.id === x.playerId)?.name}=${x.value}`).join("  ");
            out.push(`${f.name} | ${zone} [titre lu : ${r.titleName}] | ${rows} | ${Math.round(performance.now() - t0)} ms`);
            setLines([...out]);
          }
          setStep("terminé");
        }}
      />
      <p id="step" className="mt-2 text-ink-3">{step}</p>
      <pre id="result" className="mt-4 text-[12px] whitespace-pre-wrap">{lines.join("\n")}</pre>
    </div>
  );
}
