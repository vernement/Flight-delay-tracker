import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

async function readDoc(relativePath) {
  return readFile(new URL(`../../${relativePath}`, import.meta.url), 'utf8');
}

test('methodology documentation stays cautious and non-accusatory', async () => {
  const content = await readDoc('docs/methodology.md');

  assert.match(content, /compatible|peu compatible|plausible/i);
  assert.doesNotMatch(content, /pilote ment|compagnie ment|controle aerien est responsable/i);
});

test('data sources documentation states public-source limits', async () => {
  const content = await readDoc('docs/data-sources.md');

  assert.match(content, /public/i);
  assert.match(content, /protected|login/i);
});

test('evidence levels documentation defines levels A through E', async () => {
  const content = await readDoc('docs/evidence-levels.md');

  for (const level of ['A', 'B', 'C', 'D', 'E']) {
    assert.match(content, new RegExp(`\\b${level}\\b`));
  }
});
