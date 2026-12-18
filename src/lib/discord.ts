import "server-only";

const API = "https://discord.com/api/v10";

export type DiscordUser = {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
};

function credentials() {
  const id = process.env.DISCORD_CLIENT_ID;
  const secret = process.env.DISCORD_CLIENT_SECRET;
  if (!id || !secret) throw new Error("DISCORD_CLIENT_ID ou DISCORD_CLIENT_SECRET manquant");
  return { id, secret };
}

export function redirectUri(origin: string) {
  return `${origin}/api/auth/discord/callback`;
}

export function authorizeUrl(origin: string, state: string) {
  const q = new URLSearchParams({
    client_id: credentials().id,
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: "identify",
    state,
    prompt: "none",
  });
  return `https://discord.com/oauth2/authorize?${q}`;
}

/** Échange le code OAuth contre l'identité Discord de la personne */
export async function fetchDiscordUser(origin: string, code: string): Promise<DiscordUser> {
  const { id, secret } = credentials();
  const tokenRes = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: id,
      client_secret: secret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(origin),
    }),
  });
  if (!tokenRes.ok) throw new Error(`Discord a refusé le code (${tokenRes.status})`);
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const userRes = await fetch(`${API}/users/@me`, { headers: { authorization: `Bearer ${access_token}` } });
  if (!userRes.ok) throw new Error(`Profil Discord illisible (${userRes.status})`);
  return (await userRes.json()) as DiscordUser;
}

export function avatarUrl(discordId: string | null, avatar: string | null, size = 64) {
  if (!discordId || !avatar) return null;
  return `https://cdn.discordapp.com/avatars/${discordId}/${avatar}.png?size=${size}`;
}
