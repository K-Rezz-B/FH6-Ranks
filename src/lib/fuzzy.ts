// Comparaisons approximatives : la reconnaissance de texte fait de petites fautes

export function normalizeText(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function levenshtein(a: string, b: string) {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/** Ressemblance entre 0 et 1 */
export function similarity(a: string, b: string) {
  const x = normalizeText(a);
  const y = normalizeText(b);
  if (!x || !y) return 0;
  return 1 - levenshtein(x, y) / Math.max(x.length, y.length);
}

/** Meilleure ressemblance de `needle` avec un morceau de `text` de même longueur */
export function bestWindow(text: string, needle: string) {
  const t = normalizeText(text);
  const n = normalizeText(needle);
  if (!n) return 0;
  if (t.length <= n.length) return similarity(t, n);
  let best = 0;
  for (let i = 0; i + n.length <= t.length; i++) {
    const s = 1 - levenshtein(t.slice(i, i + n.length), n) / n.length;
    if (s > best) best = s;
  }
  return best;
}
