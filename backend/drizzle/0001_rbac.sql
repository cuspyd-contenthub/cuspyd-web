CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"permissions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"system" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roles_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "reauthed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "users_track_idx" ON "users" USING btree ("track","bds_year");--> statement-breakpoint
CREATE INDEX "users_last_login_idx" ON "users" USING btree ("last_login_at");--> statement-breakpoint
-- Data: built-in roles, then move each admin from the old enum column onto them.
INSERT INTO "roles" ("key", "name", "description", "permissions", "system") VALUES
  ('owner', 'Owner', 'Everything, including the team and roles. Can''t be edited.', '["*"]'::jsonb, true),
  ('admin', 'Admin', 'Runs the platform day to day: everything except managing the team and roles.', '["dashboard.view","analytics.view","students.view","students.pii","students.create","students.edit","students.suspend","students.grant","students.export","orders.view","orders.refund","orders.export","leads.view","leads.export","content.view","content.edit","plans.view","plans.edit","settings.view","settings.edit","team.view","audit.view","audit.export"]'::jsonb, true),
  ('support', 'Support', 'Helps students: profiles, access grants, suspensions, orders and leads.', '["dashboard.view","students.view","students.pii","students.create","students.edit","students.suspend","students.grant","orders.view","leads.view","plans.view"]'::jsonb, true),
  ('content', 'Content', 'Builds courses: subjects, chapters, lessons, questions and PDFs.', '["dashboard.view","content.view","content.edit"]'::jsonb, true)
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
UPDATE "users" SET "role_id" = r."id" FROM "roles" r WHERE r."key" = "users"."admin_role"::text;--> statement-breakpoint
UPDATE "sessions" SET "reauthed_at" = "created_at";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "admin_role";--> statement-breakpoint
DROP TYPE "public"."admin_role";