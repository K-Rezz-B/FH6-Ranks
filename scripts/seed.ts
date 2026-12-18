// Remplit la base : les 111 PR Stunts et les deux premiers pilotes.
// Relançable sans risque : ce qui existe déjà n'est pas touché.
import { config } from "dotenv";
config({ path: ".env.local" });

import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { db, schema } from "../src/db";
import { SEED_ACTIVITIES, slugify } from "../src/lib/seed-data";

const FIRST_PLAYERS = [
  { name: "Rezz4275", color: "#f2c14e" },
  { name: "Monsieur Toorop", color: "#4fb3e8" },
];

async function main() {
  const rows = SEED_ACTIVITIES.map(([type, en, fr, region]) => ({
    slug: slugify(en),
    type,
    nameEn: en,
    nameFr: fr,
    region,
  }));
  const slugs = new Set(rows.map((r) => r.slug));
  if (slugs.size !== rows.length) throw new Error("Deux activités ont le même slug");

  const inserted = await db()
    .insert(schema.activities)
    .values(rows)
    .onConflictDoNothing({ target: schema.activities.slug })
    .returning({ id: schema.activities.id });
  console.log(`Activités ajoutées : ${inserted.length} (sur ${rows.length})`);

  const existing = await db().select({ name: schema.players.name }).from(schema.players);
  const lines: string[] = [];
  for (const p of FIRST_PLAYERS) {
    if (existing.some((e) => e.name === p.name)) continue;
    const code = randomBytes(6).toString("base64url").slice(0, 8);
    await db().insert(schema.players).values({ ...p, codeHash: await bcrypt.hash(code, 10) });
    lines.push(`${p.name} : ${code}`);
  }
  if (lines.length) {
    writeFileSync(
      "codes-initiaux.txt",
      `Codes de connexion de départ (à changer dans Profil)\n\n${lines.join("\n")}\n`,
    );
    console.log(`Pilotes créés : ${lines.length}. Codes écrits dans codes-initiaux.txt`);
  } else {
    console.log("Pilotes déjà présents");
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
