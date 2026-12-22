import { and, eq, sql } from 'drizzle-orm';
import type { AiposDatabase } from '../db/client.ts';
import { auditEvent, workspace, workspaceRecord } from '../db/schema.ts';
import { createInitialSeedData, sampleLists } from '../seedData.ts';

export interface SampleRemoval {
  removed: number;
  kept: number;
}

/**
 * Removes the sample projects and records from a saved workspace: every record the sample data
 * created (matched by list and id), and anything else filed under a sample project. Records
 * people made in their own projects, accounts and the audit log are left alone. With
 * `apply` false it only counts. Files on disk are not touched.
 */
export async function removeSampleData(db: AiposDatabase, workspaceId: string, apply: boolean): Promise<SampleRemoval> {
  const seed = createInitialSeedData(false, []);
  const sampleProjects = new Set(seed.projects.map((p) => p.id));
  const sampleKeys = new Set(
    sampleLists(seed).flatMap((list) =>
      (seed[list as keyof typeof seed] as { id?: string }[]).map((item) => `${list}/${item.id}`)
    )
  );
  const rows = await db
    .select({ collection: workspaceRecord.collection, id: workspaceRecord.id, projectId: workspaceRecord.projectId })
    .from(workspaceRecord)
    .where(eq(workspaceRecord.workspaceId, workspaceId));
  const samples = rows.filter(
    (r) =>
      sampleKeys.has(`${r.collection}/${r.id}`) ||
      (r.projectId !== null && sampleProjects.has(r.projectId)) ||
      r.collection === 'resourceTelemetry' // sample figures; an empty workspace starts at zero
  );
  if (apply && samples.length > 0) {
    await db.transaction(async (tx) => {
      for (const row of samples) {
        await tx
          .delete(workspaceRecord)
          .where(
            and(
              eq(workspaceRecord.workspaceId, workspaceId),
              eq(workspaceRecord.collection, row.collection),
              eq(workspaceRecord.id, row.id)
            )
          );
      }
      // A new content version makes every running server read the workspace again.
      await tx
        .update(workspace)
        .set({ contentVersion: sql`${workspace.contentVersion} + 1` })
        .where(eq(workspace.id, workspaceId));
      await tx.insert(auditEvent).values({
        workspaceId,
        actorLabel: 'Sample data removal (command line)',
        role: 'system',
        action: 'SAMPLE_DATA_REMOVED',
        scope: 'global://workspace',
        outcome: 'allowed',
        detail: `Removed ${samples.length} sample records; ${rows.length - samples.length} records kept.`,
        correlationId: `corr-sample-removal-${Date.now()}`,
      });
    });
  }
  return { removed: samples.length, kept: rows.length - samples.length };
}
