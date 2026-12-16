CREATE TABLE "request_count" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "request_count_expires_at_idx" ON "request_count" USING btree ("expires_at");