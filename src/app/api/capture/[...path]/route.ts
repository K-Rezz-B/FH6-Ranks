import { get } from "@vercel/blob";

// Sert une capture du store Blob privé. Les records sont publics, leurs captures aussi.
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const pathname = path.join("/");
  if (!/^captures\/[\w.-]+$/.test(pathname)) return new Response("Introuvable", { status: 404 });

  const res = await get(pathname, { access: "private" });
  if (!res || res.statusCode !== 200) return new Response("Introuvable", { status: 404 });

  return new Response(res.stream, {
    headers: {
      "content-type": res.blob.contentType,
      // Une capture ne change jamais : le chemin contient un suffixe aléatoire
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
