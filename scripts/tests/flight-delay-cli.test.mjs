import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';

function runCli(scriptPath, args = []) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: process.cwd(),
    encoding: 'utf8',
  });
}

test('analyze-flight dry run prints a readable AF1535 summary', () => {
  const result = runCli('scripts/analyze-flight.mjs', [
    '--dry-run',
    '--flight-number=AF1535',
    '--date=2026-06-16',
    '--origin=CDG',
    '--destination=BER',
  ]);

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Flight AF1535 CDG -> BER/);
  assert.match(result.stdout, /Risque retard : eleve/i);
  assert.match(result.stdout, /Niveau de preuve : [A-E]/);
  assert.match(result.stdout, /AF7362 CDG -> LYS/);
  assert.match(result.stdout, /AF1535 CDG -> BER/);
});

test('ingest-flight-fixtures stays in dry-run mode by default', () => {
  const result = runCli('scripts/ingest-flight-fixtures.mjs');

  assert.equal(result.status, 0);
  assert.match(result.stdout, /dry-run/i);
  assert.doesNotMatch(result.stdout, /writing_enabled/i);
});
