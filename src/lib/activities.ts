import type { ActivityType } from "@/db/schema";

type TypeConfig = {
  label: string;
  plural: string;
  unit: string;
  /** true si une valeur plus grande est meilleure */
  higherIsBetter: boolean;
  decimals: number;
  inputHint: string;
};

export const ACTIVITY_TYPES: Record<ActivityType, TypeConfig> = {
  drift: {
    label: "Zone de drift",
    plural: "Zones de drift",
    unit: "pts",
    higherIsBetter: true,
    decimals: 0,
    inputHint: "178180",
  },
  danger_sign: {
    label: "Panneau de danger",
    plural: "Panneaux de danger",
    unit: "m",
    higherIsBetter: true,
    decimals: 1,
    inputHint: "312,4",
  },
  speed_trap: {
    label: "Radar",
    plural: "Radars",
    unit: "km/h",
    higherIsBetter: true,
    decimals: 1,
    inputHint: "287,3",
  },
  speed_zone: {
    label: "Zone de vitesse",
    plural: "Zones de vitesse",
    unit: "km/h",
    higherIsBetter: true,
    decimals: 1,
    inputHint: "214,8",
  },
  trailblazer: {
    label: "Trailblazer",
    plural: "Trailblazers",
    unit: "",
    higherIsBetter: false,
    decimals: 3,
    inputHint: "1:23,456",
  },
};

export const TYPE_ORDER: ActivityType[] = [
  "drift",
  "danger_sign",
  "speed_trap",
  "speed_zone",
  "trailblazer",
];

export function isActivityType(v: string): v is ActivityType {
  return v in ACTIVITY_TYPES;
}

const nf = (decimals: number) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const sec = s.toFixed(3).padStart(6, "0").replace(".", ",");
  return m > 0 ? `${m}:${sec}` : sec;
}

/** Valeur seule, sans unité : « 178 180 », « 1:23,456 » */
export function formatValue(type: ActivityType, value: number) {
  if (type === "trailblazer") return formatTime(value);
  return nf(ACTIVITY_TYPES[type].decimals).format(value);
}

/** Valeur avec unité : « 178 180 pts » */
export function formatWithUnit(type: ActivityType, value: number) {
  const unit = ACTIVITY_TYPES[type].unit;
  return unit ? `${formatValue(type, value)} ${unit}` : formatValue(type, value);
}

/** Écart signé, du point de vue de celui qui est derrière : « −7 807 » */
export function formatGap(type: ActivityType, gap: number) {
  const abs = Math.abs(gap);
  const body = type === "trailblazer" ? formatTime(abs) : formatValue(type, abs);
  return `${gap >= 0 ? "+" : "−"}${body}`;
}

/** Lit ce que tape un joueur. Renvoie null si illisible. */
export function parseValue(type: ActivityType, raw: string): number | null {
  const s = raw.trim().replace(/\s| | /g, "").replace(",", ".");
  if (!s) return null;
  if (type === "trailblazer") {
    const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(s);
    if (!m) return null;
    const total = Number(m[1] ?? 0) * 60 + Number(m[2]);
    return Number.isFinite(total) && total > 0 ? total : null;
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** a bat-il b ? */
export function beats(type: ActivityType, a: number, b: number) {
  return ACTIVITY_TYPES[type].higherIsBetter ? a > b : a < b;
}

/** Écart de `value` par rapport à `reference`, positif si `value` est meilleur */
export function advantage(type: ActivityType, value: number, reference: number) {
  return ACTIVITY_TYPES[type].higherIsBetter ? value - reference : reference - value;
}
