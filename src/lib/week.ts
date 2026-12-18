// Semaine du lundi 00:00 au dimanche 23:59, heure de Paris.
const TZ = "Europe/Paris";

/** Date du jour à Paris, au format AAAA-MM-JJ */
export function todayParis(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Semaine en cours ; offset -1 pour la semaine précédente */
export function currentWeek(now = new Date(), offset = 0) {
  const today = todayParis(now);
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // lundi = 0
  const start = addDays(today, -dow + offset * 7);
  const end = addDays(start, 6);
  // Numéro de semaine depuis une référence fixe, pour un tirage stable
  const index = Math.round(
    (Date.parse(`${start}T12:00:00Z`) - Date.parse("2026-01-05T12:00:00Z")) / (7 * 86400000),
  );
  return { start, end, index };
}

/** Instant (ms) du dimanche 23:59:59 heure de Paris pour la date donnée */
export function parisEndOfDay(iso: string) {
  const noon = new Date(`${iso}T12:00:00Z`);
  const tz = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "shortOffset" })
    .formatToParts(noon)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = /GMT([+-]\d+)(?::(\d+))?/.exec(tz ?? "");
  const offsetMin = m ? Number(m[1]) * 60 + Math.sign(Number(m[1])) * Number(m[2] ?? 0) : 0;
  return Date.parse(`${iso}T23:59:59Z`) - offsetMin * 60000;
}

/**
 * Choisit la zone de la semaine : toutes les zones passent une fois avant
 * qu'une revienne, dans un ordre mélangé mais identique pour tout le monde.
 */
export function pickOfTheWeek<T>(items: T[], weekIndex: number): T | null {
  if (items.length === 0) return null;
  const cycle = Math.floor(weekIndex / items.length);
  const order = items.map((_, i) => i);
  let seed = 2166136261 ^ cycle;
  const rand = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const pos = ((weekIndex % items.length) + items.length) % items.length;
  return items[order[pos]];
}

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shortFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

export function formatDate(iso: string) {
  return dateFmt.format(new Date(`${iso}T00:00:00Z`));
}

export function formatShortDate(iso: string) {
  return shortFmt.format(new Date(`${iso}T00:00:00Z`));
}

export function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}
