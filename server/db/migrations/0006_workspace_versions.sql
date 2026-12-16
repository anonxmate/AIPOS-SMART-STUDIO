ALTER TABLE "workspace" ADD COLUMN "content_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "access_version" integer DEFAULT 0 NOT NULL;