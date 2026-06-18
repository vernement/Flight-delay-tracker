import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(CURRENT_DIR, '..', '..');

async function readJson(relativePath) {
  const filePath = path.join(PROJECT_ROOT, relativePath);
  const content = await readFile(filePath, 'utf8');
  return JSON.parse(content);
}

async function readJsonFile(filePath) {
  const content = await readFile(filePath, 'utf8');
  return JSON.parse(content);
}

export async function loadFlightFixtures() {
  const fixturesDir = path.join(PROJECT_ROOT, 'scripts', 'fixtures', 'flights');
  const entries = await readdir(fixturesDir, { withFileTypes: true });
  const jsonFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));

  return Promise.all(
    jsonFiles.map(async (fileName) => ({
      ...(await readJsonFile(path.join(fixturesDir, fileName))),
      fixtureId: fileName.replace(/\.json$/i, ''),
    })),
  );
}

export async function loadFlightFixture(selector = {}) {
  const fixtures = await loadFlightFixtures();

  if (selector.flightInstanceId) {
    return (
      fixtures.find((fixture) => fixture.targetFlightId === selector.flightInstanceId || fixture.tracks?.[selector.flightInstanceId])
      ?? null
    );
  }

  if (selector.aircraftRegistration || selector.aircraftIcao24) {
    return (
      fixtures.find((fixture) =>
        fixture.aircraftRegistration === selector.aircraftRegistration
        || fixture.aircraftIcao24 === selector.aircraftIcao24,
      ) ?? null
    );
  }

  if (selector.flightNumber && selector.date) {
    const normalizedFlightNumber = String(selector.flightNumber).toUpperCase().replace(/\s+/g, '');
    const normalizedOrigin = String(selector.origin ?? '').trim().toUpperCase();
    const normalizedDestination = String(selector.destination ?? '').trim().toUpperCase();

    return (
      fixtures.find((fixture) =>
        fixture.flights?.some((flight) =>
          String(flight.flightNumber ?? '').toUpperCase() === normalizedFlightNumber
          && String(flight.scheduledDepartureUtc ?? '').startsWith(selector.date)
          && (!normalizedOrigin || String(flight.origin ?? '').toUpperCase() === normalizedOrigin)
          && (!normalizedDestination || String(flight.destination ?? '').toUpperCase() === normalizedDestination),
        ),
      ) ?? null
    );
  }

  return fixtures[0] ?? null;
}

export async function loadWeatherFixture() {
  return readJson(path.join('scripts', 'fixtures', 'context', 'af1535-weather.json'));
}

export async function loadAtfmFixture() {
  return readJson(path.join('scripts', 'fixtures', 'context', 'af1535-atfm.json'));
}
