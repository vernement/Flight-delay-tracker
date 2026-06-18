import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(CURRENT_DIR, '..', '..');

async function readJson(relativePath) {
  const filePath = path.join(PROJECT_ROOT, relativePath);
  const content = await readFile(filePath, 'utf8');
  return JSON.parse(content);
}

export async function loadFlightFixture() {
  return readJson(path.join('scripts', 'fixtures', 'flights', 'af1535-chain.json'));
}

export async function loadWeatherFixture() {
  return readJson(path.join('scripts', 'fixtures', 'context', 'af1535-weather.json'));
}

export async function loadAtfmFixture() {
  return readJson(path.join('scripts', 'fixtures', 'context', 'af1535-atfm.json'));
}
