import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { buildFixtureIngestPreview } from '../src/services/flightAnalysisService.js';

function resolveMode(argv) {
  return argv.includes('--run') ? 'run' : 'dry-run';
}

async function main() {
  const mode = resolveMode(process.argv.slice(2));
  const preview = await buildFixtureIngestPreview();

  console.log(`mode: ${mode}`);
  console.log(`flight_instances: ${preview.counts.flightInstances}`);
  console.log(`aircraft_rotations: ${preview.counts.aircraftRotations}`);
  console.log(`delay_attributions: ${preview.counts.delayAttributions}`);

  if (mode !== 'run') {
    console.log('dry-run only');
    return;
  }

  const outputDir = path.resolve('tmp');
  await mkdir(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, 'fixture-ingest-preview.json');
  await writeFile(outputPath, JSON.stringify(preview, null, 2), 'utf8');
  console.log(`writing_enabled -> ${outputPath}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
