import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { currentPlayer } from "@/lib/auth";
import { loadAll } from "@/lib/data";

export const metadata = { title: "Connexion" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await currentPlayer()) redirect(next ?? "/");
  const { players } = await loadAll();

  return (
    <div className="enter mx-auto max-w-[400px] pt-16">
      <h1 className="text-[28px] leading-[1.15] font-medium">Connexion</h1>
      <p className="mt-2 text-ink-2">Pour poser tes records. Tout le monde peut regarder sans compte.</p>
      <LoginForm players={players} next={next ?? "/"} />
    </div>
  );
}
