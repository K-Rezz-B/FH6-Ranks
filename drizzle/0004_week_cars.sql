CREATE TABLE "week_cars" (
	"week_start" date PRIMARY KEY NOT NULL,
	"car" text NOT NULL,
	"chosen_by" integer,
	"chosen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "week_cars" ADD CONSTRAINT "week_cars_chosen_by_players_id_fk" FOREIGN KEY ("chosen_by") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;