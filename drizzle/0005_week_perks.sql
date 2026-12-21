CREATE TYPE "public"."perk_kind" AS ENUM('car', 'tune', 'zone');--> statement-breakpoint
ALTER TABLE "week_cars" ALTER COLUMN "car" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "week_cars" ADD COLUMN "kind" "perk_kind" DEFAULT 'car' NOT NULL;--> statement-breakpoint
ALTER TABLE "week_cars" ADD COLUMN "tune_code" text;--> statement-breakpoint
ALTER TABLE "week_cars" ADD COLUMN "activity_id" integer;--> statement-breakpoint
ALTER TABLE "week_cars" ADD CONSTRAINT "week_cars_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE set null ON UPDATE no action;