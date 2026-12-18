import type { ActivityType } from "@/db/schema";
import { ACTIVITY_TYPES, formatValue } from "@/lib/activities";

/** Un score : chiffres en mono tabulaire, unité plus discrète à côté */
export function Value({ type, value, className = "" }: { type: ActivityType; value: number; className?: string }) {
  const unit = ACTIVITY_TYPES[type].unit;
  return (
    <span className={`whitespace-nowrap ${className}`}>
      <span className="num">{formatValue(type, value)}</span>
      {unit && <span className="ml-1 text-[0.8em] text-ink-2">{unit}</span>}
    </span>
  );
}
