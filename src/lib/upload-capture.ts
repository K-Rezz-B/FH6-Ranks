"use client";

/** Réduit l'image en WebP (2000 px de large au plus) */
export async function toWebp(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("conversion"))), "image/webp", 0.86),
  );
}

/** Envoie la capture au stockage et renvoie son chemin, à enregistrer avec le record */
export async function uploadCapture(file: Blob): Promise<string> {
  const webp = await toWebp(file);
  const res = await fetch("/api/upload", { method: "POST", headers: { "content-type": "image/webp" }, body: webp });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "envoi");
  return json.url;
}

export function isJxr(file: File) {
  return /\.jxr$/i.test(file.name) || file.type === "image/vnd.ms-photo";
}

/** Date locale (AAAA-MM-JJ) de la dernière modification du fichier : celle de la capture */
export function fileDate(file: File, today: string) {
  if (!file.lastModified) return today;
  const d = new Date(file.lastModified);
  const iso = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return iso <= today ? iso : today;
}
