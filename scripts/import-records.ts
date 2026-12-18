// Ajoute des records lus sur des captures du classement du jeu.
// Usage : npx tsx scripts/import-records.ts imports/records.json
// Relançable : un record identique (zone, pilote, score) déjà présent est ignoré.
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { db, schema } from "../src/db";

type Entry = {
  slug: string;
  /** Nom exact affiché dans le jeu, pour corriger la traduction */
  nameFr?: string;
  player: string;
  value: number;
  date: string;
  youtubeUrl?: string;
};

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("Usage : tsx scripts/import-records.ts <fichier.json>");
  const entries: Entry[] = JSON.parse(readFileSync(file, "utf8"));

  const players = await db().select().from(schema.players);
  const activities = await db().select().from(schema.activities);

  for (const e of entries) {
    const activity = activities.find((a) => a.slug === e.slug);
    const player = players.find((p) => p.name === e.player);
    if (!activity) throw new Error(`Zone inconnue : ${e.slug}`);
    if (!player) throw new Error(`Pilote inconnu : ${e.player}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) throw new Error(`Date invalide : ${e.date}`);

    if (e.nameFr && e.nameFr !== activity.nameFr) {
      await db().update(schema.activities).set({ nameFr: e.nameFr }).where(eq(schema.activities.id, activity.id));
      activity.nameFr = e.nameFr;
      console.log(`Nom corrigé : ${activity.nameEn} → ${e.nameFr}`);
    }

    const existing = await db()
      .select({ id: schema.records.id })
      .from(schema.records)
      .where(
        and(
          eq(schema.records.activityId, activity.id),
          eq(schema.records.playerId, player.id),
          eq(schema.records.value, e.value),
        ),
      );
    if (existing.length) {
      console.log(`Déjà là : ${activity.nameFr} · ${player.name} · ${e.value}`);
      continue;
    }
    await db().insert(schema.records).values({
      activityId: activity.id,
      playerId: player.id,
      value: e.value,
      achievedOn: e.date,
      youtubeUrl: e.youtubeUrl ?? null,
    });
    console.log(`Ajouté : ${activity.nameFr} · ${player.name} · ${e.value} (${e.date})`);
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
