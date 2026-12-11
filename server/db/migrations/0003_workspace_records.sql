CREATE TABLE "workspace_record" (
	"workspace_id" text NOT NULL,
	"collection" text NOT NULL,
	"id" text NOT NULL,
	"project_id" text,
	"position" integer NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_record_workspace_id_collection_id_pk" PRIMARY KEY("workspace_id","collection","id")
);
--> statement-breakpoint
ALTER TABLE "workspace_record" ADD CONSTRAINT "workspace_record_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workspace_record_project_idx" ON "workspace_record" USING btree ("workspace_id","project_id");