CREATE TYPE "public"."activity_type" AS ENUM('drift', 'danger_sign', 'speed_trap', 'speed_zone', 'trailblazer');--> statement-breakpoint
CREATE TABLE "activities" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"type" "activity_type" NOT NULL,
	"name_fr" text NOT NULL,
	"name_en" text NOT NULL,
	"region" text NOT NULL,
	"x" real,
	"y" real,
	CONSTRAINT "activities_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"code_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "players_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "records" (
	"id" serial PRIMARY KEY NOT NULL,
	"activity_id" integer NOT NULL,
	"player_id" integer NOT NULL,
	"value" double precision NOT NULL,
	"achieved_on" date NOT NULL,
	"youtube_url" text,
	"proof_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "records_activity_idx" ON "records" USING btree ("activity_id");--> statement-breakpoint
CREATE INDEX "records_player_idx" ON "records" USING btree ("player_id");