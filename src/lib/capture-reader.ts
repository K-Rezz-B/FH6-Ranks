"use client";

// Lecture d'une capture du classement du jeu, entièrement dans le navigateur (Tesseract).
// La mise en page du jeu guide la lecture : en-tête jaune -> colonnes -> une case par lecture.

import type { Worker } from "tesseract.js";
import type { ActivityType } from "@/db/schema";
import { parseValue } from "./activities";
import { bestWindow, similarity } from "./fuzzy";

export type ReaderActivity = { id: number; type: ActivityType; name: string };
export type ReaderPlayer = { id: number; name: string };

export type CaptureResult = {
  activityId: number | null;
  /** Type deviné même quand le nom de la zone n'a pas été lu */
  type: ActivityType | null;
  rows: { playerId: number; value: number }[];
  /** Nom de zone lu dans le titre, même s'il ne correspond à aucune zone connue */
  titleName: string;
};

type Img = { d: Uint8ClampedArray; w: number; h: number };
type Box = { x0: number; x1: number; y0: number; y1: number; dark: boolean };

const TYPE_PREFIXES: [RegExp, ActivityType][] = [
  [/zone\s*de\s*drift/i, "drift"],
  [/panneau\s*(de\s*)?danger/i, "danger_sign"],
  [/zone\s*de\s*vitesse/i, "speed_zone"],
  [/radar/i, "speed_trap"],
  [/m[ée]ga\s*trail|trail\s*blazer/i, "trailblazer"],
];

let workerPromise: Promise<Worker> | null = null;
async function getWorker() {
  workerPromise ??= import("tesseract.js").then((t) => t.createWorker("fra"));
  return workerPromise;
}

export async function readCapture(
  file: Blob,
  activities: ReaderActivity[],
  players: ReaderPlayer[],
  onStep?: (label: string) => void,
): Promise<CaptureResult> {
  onStep?.("Préparation de l'image");
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  const img: Img = { d: ctx.getImageData(0, 0, canvas.width, canvas.height).data, w: canvas.width, h: canvas.height };

  onStep?.("Chargement du lecteur de texte");
  const worker = await getWorker();
  const { PSM } = await import("tesseract.js");

  const readBox = async (box: Box, whitelist = "") => {
    const crop = cropForOcr(canvas, box);
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: whitelist });
    const { data } = await worker.recognize(crop);
    return data.text.trim();
  };

  const header = findHeader(img);
  if (header) {
    // Classement complet : titre au-dessus, une ligne par pilote dessous
    const W = header.xR - header.xL;
    onStep?.("Lecture du nom de la zone");
    const title = findTitle(img, header);
    const titleText = title
      ? await readBox({ x0: header.xL, x1: title.x1, y0: title.y0, y1: title.y1, dark: true })
      : "";
    const rows: RawRow[] = [];
    const lines = findRows(img, header);
    for (let i = 0; i < lines.length; i++) {
      onStep?.(`Lecture des scores (${i + 1}/${lines.length})`);
      const r = lines[i];
      const dark = r.kind === "dark";
      const name = await readBox({ x0: header.xL + W * 0.07, x1: header.xL + W * 0.47, y0: r.y0, y1: r.y1, dark });
      const player = matchPlayer(name, players);
      if (!player || rows.some((x) => x.playerId === player.id)) continue;
      const score = await readBox({ x0: header.xL + W * 0.8, x1: header.xR, y0: r.y0, y1: r.y1, dark }, "0123456789 ,.:PTSmk");
      rows.push({ playerId: player.id, raw: score });
    }
    return finish(titleText, rows, activities);
  }

  // Autre écran (duel « VS »…) : lecture de la page entière, ligne par ligne
  onStep?.("Lecture de la capture");
  const full = cropForOcr(canvas, { x0: 0, x1: img.w, y0: 0, y1: img.h, dark: false }, false);
  await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO, tessedit_char_whitelist: "" });
  const { data } = await worker.recognize(full);
  const lines = data.text.split("\n");
  const rows: RawRow[] = [];
  for (const line of lines) {
    const player = matchPlayer(line, players);
    if (player && !rows.some((x) => x.playerId === player.id)) rows.push({ playerId: player.id, raw: line });
  }
  return finish(lines.find((l) => TYPE_PREFIXES.some(([re]) => re.test(l))) ?? "", rows, activities);
}

type RawRow = { playerId: number; raw: string };

function finish(titleText: string, rows: RawRow[], activities: ReaderActivity[]): CaptureResult {
  const prefix = TYPE_PREFIXES.find(([re]) => re.test(titleText));
  const type = prefix?.[1] ?? null;
  // Bords du bandeau lus comme « | » ou « ] » : on ne garde que du texte
  const rest = (prefix ? titleText.replace(prefix[0], "") : titleText).replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
  let activityId: number | null = null;
  if (rest.length >= 3) {
    let best = 0;
    for (const a of activities) {
      if (type && a.type !== type) continue;
      // Les caractères parasites en fin de titre ne doivent pas faire rater une zone au nom court
      const s = Math.max(similarity(rest, a.name), similarity(rest.slice(0, a.name.length + 2), a.name));
      if (s > best) {
        best = s;
        activityId = a.id;
      }
    }
    if (best < 0.6) activityId = null;
  }
  const t = activities.find((a) => a.id === activityId)?.type ?? type;
  const parsed = rows
    .map((r) => ({ playerId: r.playerId, value: extractValue(r.raw, t) }))
    .filter((r): r is { playerId: number; value: number } => r.value !== null);
  return { activityId, type: t, rows: parsed, titleName: rest.length >= 3 ? rest : "" };
}

function matchPlayer(text: string, players: ReaderPlayer[]) {
  let best: ReaderPlayer | null = null;
  let score = 0.7;
  for (const p of players) {
    const s = bestWindow(text, p.name);
    if (s > score) {
      score = s;
      best = p;
    }
  }
  return best;
}

/** Extrait le score d'un texte lu, selon l'unité du type d'activité */
function extractValue(raw: string, type: ActivityType | null): number | null {
  const s = raw.replace(/[Oo]/g, "0");
  const tries: [RegExp, ActivityType][] = [
    // Au plus deux groupes de trois chiffres : un caractère parasite collé devant (icône) est ignoré
    [/(\d{1,3}[ .]\d{3}|\d{3,6})\s*P\s*T\s*S/i, "drift"],
    [/(\d{1,4}[.,]\d{1,2})\s*m(?!\/)/i, "danger_sign"],
    [/(\d{1,3}[.,]\d)\s*km/i, "speed_trap"],
    [/(\d{1,2}:\d{2}[.,]\d{3})/, "trailblazer"],
  ];
  for (const [re, kind] of tries) {
    if (type && kind !== type && !(kind === "speed_trap" && type === "speed_zone")) continue;
    const m = re.exec(s);
    if (!m) continue;
    // Un score de drift fait au plus deux groupes de trois chiffres : on ignore ce qui précède
    const txt = kind === "drift" ? m[1].replace(/[ .]/g, "") : m[1];
    const v = parseValue(type ?? kind, txt);
    if (v !== null) return v;
  }
  return null;
}

/* ---------- Analyse de la mise en page ---------- */

function px(img: Img, x: number, y: number) {
  const i = (y * img.w + x) * 4;
  return [img.d[i], img.d[i + 1], img.d[i + 2]] as const;
}
function lum(img: Img, x: number, y: number) {
  const [r, g, b] = px(img, x, y);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}
function isYellow(img: Img, x: number, y: number) {
  const [r, g, b] = px(img, x, y);
  return r > 150 && g > 200 && b < 100;
}

/** En-tête jaune « Pilote / Voiture / Classe / Points » */
function findHeader(img: Img) {
  let best: { y0: number; y1: number } | null = null;
  let y0 = -1;
  for (let y = 0; y <= img.h; y++) {
    let n = 0;
    if (y < img.h) for (let x = 0; x < img.w; x += 2) if (isYellow(img, x, y)) n++;
    const on = y < img.h && n / (img.w / 2) > 0.45;
    if (on && y0 < 0) y0 = y;
    if (!on && y0 >= 0) {
      if (y - y0 > 20 && (!best || y - y0 > best.y1 - best.y0)) best = { y0, y1: y };
      y0 = -1;
    }
  }
  if (!best) return null;
  const ym = Math.round((best.y0 + best.y1) / 2);
  let xL = 0;
  let xR = img.w - 1;
  while (xL < img.w && !isYellow(img, xL, ym)) xL++;
  while (xR > 0 && !isYellow(img, xR, ym)) xR--;
  return { ...best, xL, xR };
}
type Header = NonNullable<ReturnType<typeof findHeader>>;

/** Lignes du tableau : bandes franchement sombres ou claires dans la colonne des scores */
function findRows(img: Img, hd: Header) {
  const W = hd.xR - hd.xL;
  const xa = hd.xL + Math.round(W * 0.55);
  const xb = hd.xL + Math.round(W * 0.95);
  const kind = (y: number) => {
    const v: number[] = [];
    for (let x = xa; x < xb; x += 4) v.push(lum(img, x, y));
    v.sort((a, b) => a - b);
    const med = v[v.length >> 1];
    return med < 70 ? "dark" : med > 185 ? "light" : null;
  };
  const rows: { kind: "dark" | "light"; y0: number; y1: number }[] = [];
  let cur: (typeof rows)[number] | null = null;
  let misses = 0;
  for (let y = hd.y1 + 2; y < img.h; y++) {
    const k = kind(y);
    if (k && cur && cur.kind === k) {
      cur.y1 = y;
      misses = 0;
      continue;
    }
    if (cur && cur.y1 - cur.y0 > 25) rows.push(cur);
    cur = k ? { kind: k, y0: y, y1: y } : null;
    if (!k && ++misses > 40 && rows.length) break;
  }
  if (cur && cur.y1 - cur.y0 > 25) rows.push(cur);
  return rows.slice(0, 12);
}

/** Bandeau noir du titre, juste au-dessus de l'en-tête (texte blanc sur noir, fond turquoise autour) */
function findTitle(img: Img, hd: Header) {
  const W = hd.xR - hd.xL;
  let y1 = -1;
  let y0 = -1;
  for (let y = hd.y0 - 1; y > Math.max(0, hd.y0 - 200); y--) {
    let n = 0;
    let total = 0;
    for (let x = hd.xL + W * 0.02; x < hd.xL + W * 0.25; x += 3) {
      const [r, g, b] = px(img, Math.round(x), y);
      if (Math.max(r, g, b) - Math.min(r, g, b) < 40) n++;
      total++;
    }
    const on = n / total > 0.8;
    if (on && y1 < 0) y1 = y;
    if (!on && y1 >= 0) {
      y0 = y + 1;
      break;
    }
  }
  if (!(y1 > 0 && y0 > 0 && y1 - y0 > 20)) return null;
  // Bord droit du bandeau : on avance tant que les pixels restent sans couleur (noir ou texte blanc)
  const ym = Math.round((y0 + y1) / 2);
  let x1 = Math.round(hd.xL + W * 0.02);
  let colored = 0;
  for (let x = x1; x < img.w; x++) {
    const [r, g, b] = px(img, x, ym);
    const [r2, g2, b2] = px(img, x, Math.round(y0 + (y1 - y0) * 0.2));
    const isColored = Math.max(r, g, b) - Math.min(r, g, b) >= 40 && Math.max(r2, g2, b2) - Math.min(r2, g2, b2) >= 40;
    colored = isColored ? colored + 1 : 0;
    if (colored >= 6) break;
    x1 = x;
  }
  return { y0, y1, x1: Math.min(img.w, x1 + 4) };
}

/** Découpe une case, met le texte en noir sur blanc, agrandit et ajoute une marge */
function cropForOcr(src: HTMLCanvasElement, box: Box, binarize = true) {
  const left = Math.max(0, Math.round(box.x0));
  const top = Math.max(0, Math.round(box.y0));
  const width = Math.min(src.width - left, Math.round(box.x1 - box.x0));
  const height = Math.min(src.height - top, Math.round(box.y1 - box.y0));
  const scale = Math.max(1, 80 / height, binarize ? 2 : 1);
  const pad = 20;
  const out = document.createElement("canvas");
  out.width = Math.round(width * scale) + pad * 2;
  out.height = Math.round(height * scale) + pad * 2;
  const c = out.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, out.width, out.height);
  c.imageSmoothingQuality = "high";
  c.drawImage(src, left, top, width, height, pad, pad, out.width - pad * 2, out.height - pad * 2);

  const data = c.getImageData(0, 0, out.width, out.height);
  const p = data.data;
  // Niveaux de gris, étirement du contraste, inversion si fond sombre, seuil
  let min = 255;
  let max = 0;
  const g = new Float32Array(p.length / 4);
  for (let i = 0; i < g.length; i++) {
    const v = 0.299 * p[i * 4] + 0.587 * p[i * 4 + 1] + 0.114 * p[i * 4 + 2];
    g[i] = box.dark ? 255 - v : v;
  }
  for (let y = pad; y < out.height - pad; y++)
    for (let x = pad; x < out.width - pad; x++) {
      const v = g[y * out.width + x];
      if (v < min) min = v;
      if (v > max) max = v;
    }
  const span = Math.max(1, max - min);
  for (let i = 0; i < g.length; i++) {
    const x = i % out.width;
    const y = (i / out.width) | 0;
    const inside = x >= pad && x < out.width - pad && y >= pad && y < out.height - pad;
    let v = inside ? ((g[i] - min) / span) * 255 : 255;
    if (binarize) v = v < 140 ? 0 : 255;
    p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v;
    p[i * 4 + 3] = 255;
  }
  c.putImageData(data, 0, 0);
  return out;
}
