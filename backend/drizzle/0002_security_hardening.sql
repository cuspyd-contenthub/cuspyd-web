ALTER TYPE "public"."otp_purpose" ADD VALUE 'reauth';--> statement-breakpoint
CREATE INDEX "lessons_file_idx" ON "lessons" USING btree (("data"->>'fileId'));--> statement-breakpoint
CREATE INDEX "orders_paid_idx" ON "orders" USING btree ("paid_at") WHERE status = 'paid';--> statement-breakpoint
CREATE INDEX "test_attempts_user_idx" ON "test_attempts" USING btree ("user_id","lesson_id","submitted_at");