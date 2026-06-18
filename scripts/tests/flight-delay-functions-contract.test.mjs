import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CALLABLE_OPTIONS,
  analyzeTrackedFlightHandler,
  archiveTrackedFlightHandler,
  createTrackedFlightHandler,
  refreshTrackedFlightHandler,
} from '../../functions/index.js';
import { FLIGHT_DELAY_APP_ID, buildFlightDelayDocPath } from '../../src/lib/firestorePaths.js';

function createMemoryStore() {
  const docs = new Map();

  return {
    docs,
    async getDocument(path) {
      return docs.has(path) ? structuredClone(docs.get(path)) : null;
    },
    async setDocument(path, data) {
      docs.set(path, structuredClone(data));
      return structuredClone(data);
    },
    async updateDocument(path, patch) {
      const current = docs.get(path) ?? {};
      const next = { ...current, ...structuredClone(patch) };
      docs.set(path, next);
      return structuredClone(next);
    },
  };
}

test('createTrackedFlightHandler rejects unauthenticated requests', async () => {
  const store = createMemoryStore();

  await assert.rejects(
    () =>
      createTrackedFlightHandler(
        {
          auth: null,
          data: {
            flightNumber: 'AF1535',
            date: '2026-06-16',
            origin: 'CDG',
            destination: 'BER',
          },
        },
        { store, nowIso: '2026-06-18T12:00:00Z' },
      ),
    /unauthenticated/i,
  );
});

test('callable functions use the europe-west1 region and public invoker required by Firebase callable endpoints', () => {
  assert.deepEqual(CALLABLE_OPTIONS, {
    region: 'europe-west1',
    invoker: 'public',
  });
});

test('createTrackedFlightHandler writes tracked flights under the flightDelay namespace', async () => {
  const store = createMemoryStore();
  const response = await createTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        flightNumber: 'af 1535',
        date: '2026-06-16',
        origin: 'CDG',
        destination: 'BER',
      },
    },
    { store, nowIso: '2026-06-18T12:00:00Z' },
  );

  const trackedFlightPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'tracked_flights',
    response.trackedFlightId,
  );

  assert.equal(response.trackedFlight.flightNumber, 'AF1535');
  assert.equal(response.trackedFlight.status, 'active');
  assert.equal(store.docs.has(trackedFlightPath), true);
});

test('analyzeTrackedFlightHandler creates an analysis run and persists analysis documents', async () => {
  const store = createMemoryStore();
  const created = await createTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        flightNumber: 'AF1535',
        date: '2026-06-16',
        origin: 'CDG',
        destination: 'BER',
      },
    },
    { store, nowIso: '2026-06-18T12:00:00Z' },
  );

  const response = await analyzeTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        trackedFlightId: created.trackedFlightId,
      },
    },
    { store, nowIso: '2026-06-18T12:05:00Z' },
  );

  const analysisRunPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'analysis_runs',
    response.analysisRun.id,
  );
  const targetFlightPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'flight_instances',
    'AF1535_2026-06-16_CDG_BER',
  );
  const delayAttributionPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'delay_attributions',
    'AF1535_2026-06-16_CDG_BER',
  );
  const trackedFlightPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'tracked_flights',
    created.trackedFlightId,
  );
  const trackedFlight = await store.getDocument(trackedFlightPath);

  assert.equal(response.analysisRun.status, 'success');
  assert.equal(response.analysisRun.dataCompleteness.schedule, true);
  assert.equal(response.analysisRun.dataCompleteness.aircraftRegistration, true);
  assert.equal(response.analysisRun.dataCompleteness.adsbTrack, true);
  assert.equal(response.analysisRun.dataCompleteness.previousRotations, true);
  assert.equal(response.analysisRun.dataCompleteness.weather, true);
  assert.equal(response.analysisRun.dataCompleteness.atfmContext, true);
  assert.equal(response.analysisRun.targetFlightId, 'AF1535_2026-06-16_CDG_BER');
  assert.equal(trackedFlight.analysis.summary.headline, 'Flight AF1535 CDG -> BER');
  assert.equal(trackedFlight.analysis.summary.chainRows.length, 3);
  assert.equal(store.docs.has(analysisRunPath), true);
  assert.equal(store.docs.has(targetFlightPath), true);
  assert.equal(store.docs.has(delayAttributionPath), true);
});

test('analyzeTrackedFlightHandler returns a structured unknown verdict when fixture coverage is unavailable', async () => {
  const store = createMemoryStore();
  const created = await createTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        flightNumber: 'AF1535',
        date: '2026-06-19',
        origin: 'BER',
        destination: 'CDG',
      },
    },
    { store, nowIso: '2026-06-18T12:00:00Z' },
  );

  const response = await analyzeTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        trackedFlightId: created.trackedFlightId,
      },
    },
    { store, nowIso: '2026-06-18T12:05:00Z' },
  );

  const trackedFlightPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'tracked_flights',
    created.trackedFlightId,
  );
  const trackedFlight = await store.getDocument(trackedFlightPath);

  assert.equal(response.analysisRun.status, 'failed');
  assert.equal(response.analysis.verdict.code, 'UNKNOWN');
  assert.equal(response.analysis.summary.headline, 'Flight AF1535 BER -> CDG');
  assert.equal(response.analysis.summary.evidenceLabel, 'E');
  assert.match(response.analysis.summary.immediateCauseLabel, /fixture|MVP/i);
  assert.equal(trackedFlight.analysis.summary.headline, 'Flight AF1535 BER -> CDG');
});

test('refreshTrackedFlightHandler reuses the analysis flow and updates lastAnalysisRunId', async () => {
  const store = createMemoryStore();
  const created = await createTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        flightNumber: 'AF1535',
        date: '2026-06-16',
        origin: 'CDG',
        destination: 'BER',
      },
    },
    { store, nowIso: '2026-06-18T12:00:00Z' },
  );

  const refreshed = await refreshTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        trackedFlightId: created.trackedFlightId,
      },
    },
    { store, nowIso: '2026-06-18T12:10:00Z' },
  );

  const trackedFlightPath = buildFlightDelayDocPath(
    FLIGHT_DELAY_APP_ID,
    'tracked_flights',
    created.trackedFlightId,
  );
  const trackedFlight = await store.getDocument(trackedFlightPath);

  assert.equal(refreshed.analysisRun.id, trackedFlight.lastAnalysisRunId);
});

test('archiveTrackedFlightHandler archives tracked flights without touching other namespaces', async () => {
  const store = createMemoryStore();
  const created = await createTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        flightNumber: 'AF1535',
        date: '2026-06-16',
        origin: 'CDG',
        destination: 'BER',
      },
    },
    { store, nowIso: '2026-06-18T12:00:00Z' },
  );

  const archived = await archiveTrackedFlightHandler(
    {
      auth: { uid: 'user-1' },
      data: {
        trackedFlightId: created.trackedFlightId,
      },
    },
    { store, nowIso: '2026-06-18T12:15:00Z' },
  );

  assert.equal(archived.trackedFlight.status, 'archived');
  assert.equal(archived.trackedFlight.archivedAt, '2026-06-18T12:15:00Z');
});
