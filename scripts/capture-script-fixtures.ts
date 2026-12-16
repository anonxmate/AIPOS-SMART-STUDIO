/**
 * Captures golden fixtures for the preserved demo story engine (ADR 0005).
 * Usage: npm run fixtures:scripting
 * Makes no network calls. Review the Git diff before committing new fixtures.
 */
import fs from 'node:fs';
import path from 'node:path';
import { generateProductionScriptDemoFallback } from '../server/services/geminiService.ts';
import { scriptGenerationOutputSchema } from '../server/contracts/scriptGeneration.ts';
import { SCRIPT_FIXTURE_INPUTS } from '../tests/fixtures/scripting/inputs.ts';

const outDir = path.resolve(import.meta.dirname, '../tests/fixtures/scripting');

for (const input of SCRIPT_FIXTURE_INPUTS) {
  const output = scriptGenerationOutputSchema.parse(generateProductionScriptDemoFallback(input));
  const file = path.join(outDir, `${input.vertical}.demo.json`);
  fs.writeFileSync(file, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  process.stdout.write(`wrote ${path.relative(process.cwd(), file)}\n`);
}
