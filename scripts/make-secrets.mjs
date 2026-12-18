// Génère AUTH_SECRET et les codes de départ des pilotes.
// Écrit les codes en clair dans codes-initiaux.txt (ignoré par git)
// et les valeurs à envoyer à Vercel dans .secrets-tmp/ (ignoré par git).
import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";

const players = [
  { name: "Rezz4275", color: "#f2c14e" },
  { name: "Monsieur Toorop", color: "#4fb3e8" },
];

const lines = [];
const seed = [];
for (const p of players) {
  const code = randomBytes(6).toString("base64url").slice(0, 8);
  lines.push(`${p.name} : ${code}`);
  seed.push({ ...p, codeHash: await bcrypt.hash(code, 10) });
}

mkdirSync(".env.secrets-tmp", { recursive: true });
writeFileSync(".env.secrets-tmp/AUTH_SECRET", randomBytes(48).toString("base64url"));
writeFileSync(".env.secrets-tmp/SEED_PLAYERS", JSON.stringify(seed));
writeFileSync("codes-initiaux.txt", `Codes de connexion de départ (à changer dans Profil)\n\n${lines.join("\n")}\n`);
console.log("ok");
