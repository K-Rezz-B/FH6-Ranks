import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeUrl } from "@/lib/discord";

const OAUTH_COOKIE = "fh6_oauth";

/**
 * Démarre la connexion Discord.
 * intent : login (se connecter), link (lier au pilote connecté), invite (rejoindre via une invitation)
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const intent = url.searchParams.get("intent") ?? "login";
  if (!["login", "link", "invite"].includes(intent)) return new Response("Intention inconnue", { status: 400 });

  const next = url.searchParams.get("next") ?? "/";
  const state = randomBytes(24).toString("base64url");
  const payload = {
    state,
    intent,
    token: intent === "invite" ? url.searchParams.get("token") ?? "" : "",
    next: next.startsWith("/") && !next.startsWith("//") ? next : "/",
  };

  const res = NextResponse.redirect(authorizeUrl(url.origin, state));
  res.cookies.set(OAUTH_COOKIE, JSON.stringify(payload), {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/api/auth/discord",
    maxAge: 600,
  });
  return res;
}
