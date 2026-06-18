import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { analyzeFlight } from '../src/services/flightAnalysisService.js';

function parseArgs(argv) {
  const args = Object.fromEntries(
    argv
      .filter((entry) => entry.startsWith('--'))
      .map((entry) => {
        const [key, value] = entry.replace(/^--/, '').split('=');
        return [key, value ?? true];
      }),
  );

  return {
    mode: args.run ? 'run' : 'dry-run',
    flightNumber: args['flight-number'] ?? 'AF1535',
    date: args.date ?? '2026-06-16',
    origin: args.origin ?? 'CDG',
    destination: args.destination ?? 'BER',
  };
}

function renderSummary(result) {
  const lines = [
    result.summary.headline,
    `Risque retard : ${result.summary.delayRiskLabel}`,
    `Retard probable : ${result.summary.delayRangeLabel}`,
    `Cause immediate : ${result.summary.immediateCauseLabel}`,
    `Cause racine probable : ${result.summary.rootCauseLabel}`,
    `Niveau de preuve : ${result.summary.evidenceLabel}`,
    '',
  ];

  for (const row of result.summary.chainRows) {
    lines.push(`${row.flightNumber} ${row.origin} -> ${row.destination}`);
    lines.push(`  ${row.inheritedDelayLabel}`);
    lines.push(`  ${row.primaryDelayLabel}`);
    lines.push(`  ${row.causeLabel}`);
    lines.push('');
  }

  return lines.join('\n').trim();
}

async function persistRunPayload(result) {
  const outputDir = path.resolve('tmp');
  await mkdir(outputDir, { recursive: true });
  const outputPath = path.join(outputDir, 'flight-analysis-output.json');
  await writeFile(outputPath, JSON.stringify(result, null, 2), 'utf8');
  return outputPath;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const result = await analyzeFlight(args);

  console.log(renderSummary(result));

  if (args.mode === 'run') {
    const outputPath = await persistRunPayload(result);
    console.log(`writing_enabled -> ${outputPath}`);
  } else {
    console.log('dry-run only');
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
