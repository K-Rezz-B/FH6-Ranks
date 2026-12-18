import {
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const activityType = pgEnum("activity_type", [
  "drift",
  "danger_sign",
  "speed_trap",
  "speed_zone",
  "trailblazer",
]);

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color").notNull(),
  codeHash: text("code_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  type: activityType("type").notNull(),
  nameFr: text("name_fr").notNull(),
  nameEn: text("name_en").notNull(),
  region: text("region").notNull(),
  // Position sur l'image de la carte, normalisée entre 0 et 1
  x: real("x"),
  y: real("y"),
});

export const records = pgTable(
  "records",
  {
    id: serial("id").primaryKey(),
    activityId: integer("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    // Points, mètres, km/h ou secondes selon le type d'activité
    value: doublePrecision("value").notNull(),
    achievedOn: date("achieved_on").notNull(),
    youtubeUrl: text("youtube_url"),
    proofUrl: text("proof_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("records_activity_idx").on(t.activityId),
    index("records_player_idx").on(t.playerId),
  ],
);

export type Player = typeof players.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type RecordRow = typeof records.$inferSelect;
export type ActivityType = (typeof activityType.enumValues)[number];
