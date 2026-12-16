-- The provider's correct name and address, confirmed by the Product Owner (ADR 0008).
-- Corrects the saved provider record only; its id, settings and history stay as they are.
UPDATE "workspace_record"
SET "data" = jsonb_set(jsonb_set("data", '{name}', '"VidoGrid.ai"'), '{domain}', '"vidogrid.ai"')
WHERE "collection" = 'providers' AND "id" = 'prov-videogrid' AND "data"->>'name' = 'VideoGrid.ai';
