import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { currentPlayer } from "@/lib/auth";

const TYPES = new Set(["image/webp", "image/png", "image/jpeg"]);
const MAX = 4 * 1024 * 1024;

// Reçoit la capture déjà compressée par le navigateur et la range dans Vercel Blob
export async function POST(request: Request) {
  const me = await currentPlayer();
  if (!me) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });

  const type = request.headers.get("content-type") ?? "";
  if (!TYPES.has(type)) return NextResponse.json({ error: "Format d'image non pris en charge" }, { status: 415 });

  const body = await request.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > MAX)
    return NextResponse.json({ error: "Image vide ou trop lourde" }, { status: 413 });

  const ext = type.split("/")[1];
  // Le store Blob est privé : on garde le chemin, et /api/capture/... sert l'image
  const blob = await put(`captures/${me.id}-${Date.now()}.${ext}`, body, {
    access: "private",
    contentType: type,
    addRandomSuffix: true,
  });
  return NextResponse.json({ url: blob.pathname });
}
