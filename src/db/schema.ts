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
  // Ancien code de connexion : ne sert plus une fois le compte Discord lié
  codeHash: text("code_hash"),
  discordId: text("discord_id").unique(),
  discordAvatar: text("discord_avatar"),
  // Dernière fois que le pilote a vu le récapitulatif « Depuis ta dernière visite »
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Lien d'invitation à usage unique pour qu'un nouveau pilote rejoigne avec Discord */
export const invites = pgTable("invites", {
  id: serial("id").primaryKey(),
  tokenHash: text("token_hash").notNull().unique(),
  createdBy: integer("created_by")
    .notNull()
    .references(() => players.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedBy: integer("used_by").references(() => players.id, { onDelete: "set null" }),
  usedAt: timestamp("used_at", { withTimezone: true }),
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
    // Pilote qui a saisi le score (peut être un autre, via une capture qui montre plusieurs pilotes)
    addedBy: integer("added_by").references(() => players.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("records_activity_idx").on(t.activityId),
    index("records_player_idx").on(t.playerId),
  ],
);

export const perkKind = pgEnum("perk_kind", ["car", "tune", "zone"]);

// Privilège choisi par le vainqueur de la semaine précédente pour le défi d'une semaine (un seul) :
// voiture imposée, réglages imposés (code de partage du jeu) ou zone choisie parmi trois
export const weekPerks = pgTable("week_cars", {
  weekStart: date("week_start").primaryKey(),
  kind: perkKind("kind").notNull().default("car"),
  // Voiture imposée, ou voiture des réglages imposés
  car: text("car"),
  tuneCode: text("tune_code"),
  activityId: integer("activity_id").references(() => activities.id, { onDelete: "set null" }),
  chosenBy: integer("chosen_by").references(() => players.id, { onDelete: "set null" }),
  chosenAt: timestamp("chosen_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Player = typeof players.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type RecordRow = typeof records.$inferSelect;
export type WeekPerk = typeof weekPerks.$inferSelect;
export type PerkKind = (typeof perkKind.enumValues)[number];
export type ActivityType = (typeof activityType.enumValues)[number];
