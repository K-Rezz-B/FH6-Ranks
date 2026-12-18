// Remplit la base : les PR Stunts et les premiers pilotes.
// Relançable sans risque : ce qui existe déjà n'est pas touché. Lancé à chaque déploiement Vercel.
//
// Les pilotes de départ viennent de la variable SEED_PLAYERS :
// [{"name":"Rezz4275","color":"#f2c14e","codeHash":"$2b$10$..."}]
import { config } from "dotenv";
config({ path: ".env.local" });

import { db, schema } from "../src/db";
import { SEED_ACTIVITIES, slugify } from "../src/lib/seed-data";

type SeedPlayer = { name: string; color: string; codeHash: string };

async function main() {
  const rows = SEED_ACTIVITIES.map(([type, en, fr, region]) => ({
    slug: slugify(en),
    type,
    nameEn: en,
    nameFr: fr,
    region,
  }));
  if (new Set(rows.map((r) => r.slug)).size !== rows.length) throw new Error("Deux activités ont le même slug");

  const inserted = await db()
    .insert(schema.activities)
    .values(rows)
    .onConflictDoNothing({ target: schema.activities.slug })
    .returning({ id: schema.activities.id });
  console.log(`Activités ajoutées : ${inserted.length} (sur ${rows.length})`);

  const seedPlayers: SeedPlayer[] = process.env.SEED_PLAYERS ? JSON.parse(process.env.SEED_PLAYERS) : [];
  const existing = await db().select({ name: schema.players.name }).from(schema.players);
  let created = 0;
  for (const p of seedPlayers) {
    if (existing.some((e) => e.name === p.name)) continue;
    await db().insert(schema.players).values(p);
    created++;
  }
  console.log(`Pilotes ajoutés : ${created}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
