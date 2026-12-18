// Applique les migrations SQL du dossier drizzle/. Lancé à chaque déploiement Vercel.
import { config } from "dotenv";
config({ path: ".env.local" });

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url || !url.startsWith("postgres")) throw new Error("DATABASE_URL manquant");
  await migrate(drizzle(neon(url)), { migrationsFolder: "drizzle" });
  console.log("Migrations appliquées");
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
