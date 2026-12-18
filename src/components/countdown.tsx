"use client";

import { useEffect, useState } from "react";

/** Temps restant avant la fin du défi, mis à jour chaque minute */
export function Countdown({ end }: { end: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (now === null) return <span className="invisible">0 j 00 h 00</span>;
  const left = Math.max(0, end - now);
  const d = Math.floor(left / 86_400_000);
  const h = Math.floor((left % 86_400_000) / 3_600_000);
  const m = Math.floor((left % 3_600_000) / 60_000);
  if (left === 0) return <span>terminé</span>;
  return (
    <span className="tabular-nums">
      {d > 0 && `${d} j `}
      {String(h).padStart(2, "0")} h {String(m).padStart(2, "0")}
    </span>
  );
}
