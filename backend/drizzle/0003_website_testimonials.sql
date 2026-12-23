CREATE TABLE "testimonials" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote" text NOT NULL,
	"name" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"tag" text DEFAULT '' NOT NULL,
	"avatar_file_id" uuid,
	"avatar_url" text,
	"published" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_avatar_file_id_files_id_fk" FOREIGN KEY ("avatar_file_id") REFERENCES "public"."files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "testimonials_sort_idx" ON "testimonials" USING btree ("published","sort");--> statement-breakpoint
-- Data: the landing page's existing testimonials, and the new permission for the built-in Admin role.
INSERT INTO "testimonials" ("quote", "name", "detail", "tag", "avatar_url", "sort") VALUES
  ('The grand tests felt harder than the real paper. On exam day I finished 40 minutes early and knew the answers felt familiar.', 'Dr. Aarav Mehta', 'NEET MDS AIR 24 · GDC Mumbai', 'NEET MDS', 'https://images.unsplash.com/photo-1531750026848-8ada78f641c2?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHw0fHxkZW50YWwlMjBzbWlsaW5nJTIwc3R1ZGVudCUyMHBvcnRyYWl0fGVufDB8fHx8MTc5NTUyMDg4M3ww&ixlib=rb-4.1.0&q=85', 0),
  ('Viva questions came straight from the flashcards I''d been revising on the bus. My examiner literally read out two of them.', 'Final-year BDS student', 'Sample review · Manipal', 'Final year BDS', 'https://images.unsplash.com/photo-1662850886700-4ec19bd30d11?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwxfHxkZW50YWwlMjBzbWlsaW5nJTIwc3R1ZGVudCUyMHBvcnRyYWl0fGVufDB8fHx8MTc5NTUyMDg4M3ww&ixlib=rb-4.1.0&q=85', 1),
  ('Dental Materials finally made sense after the 3D videos. My internal assessment marks jumped by nearly 15%.', 'Dr. Riya Sen', '2nd year BDS · MAIDS Delhi', '2nd year BDS', 'https://images.pexels.com/photos/16890883/pexels-photo-16890883.png?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940', 2),
  ('One subscription replaced my video app, question bank and test series — and cost less than the three of them together.', 'Dr. Kabir Anand', 'Intern · Saveetha Dental College', 'Intern', 'https://images.pexels.com/photos/5888158/pexels-photo-5888158.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940', 3),
  ('The year-wise plan meant I studied exactly what my syllabus asked for — nothing extra, nothing missing.', 'Dr. Meera Iyer', '1st year BDS · Government Dental College, Mumbai', '1st year BDS', 'https://images.unsplash.com/photo-1749700332031-cf99864959ea?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwxfHxpbmRpYW4lMjBkZW50YWwlMjBzdHVkZW50JTIwcG9ydHJhaXQlMjBzbWlsaW5nfGVufDB8fHx8MTc5NTUyMTA0OXww&ixlib=rb-4.1.0&q=85', 4),
  ('Score tracking kept me honest. Watching my percentile climb every week was the motivation I didn''t know I needed.', 'Dr. Nikhil Verma', 'NEET MDS AIR 48 · KGMU Lucknow', 'NEET MDS', 'https://images.unsplash.com/photo-1749700332103-cbd639404ebf?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2Mzl8MHwxfHNlYXJjaHwzfHxpbmRpYW4lMjBkZW50YWwlMjBzdHVkZW50JTIwcG9ydHJhaXQlMjBzbWlsaW5nfGVufDB8fHx8MTc5NTUyMTA0OXww&ixlib=rb-4.1.0&q=85', 5);--> statement-breakpoint
UPDATE "roles" SET "permissions" = "permissions" || '["website.edit"]'::jsonb WHERE "key" = 'admin' AND NOT ("permissions" @> '["website.edit"]'::jsonb);