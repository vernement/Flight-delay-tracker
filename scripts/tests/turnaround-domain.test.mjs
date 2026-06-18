import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_TURNAROUND_PROFILE,
  computeAvailableTurnaround,
  computeEarliestDepartureRange,
  computeInheritedDelayRange,
  estimateTurnaroundProfile,
} from '../../src/domains/turnaroundDomain.js';

test('estimateTurnaroundProfile falls back for unknown airline and aircraft type', () => {
  assert.deepEqual(
    estimateTurnaroundProfile({
      airlineIata: 'ZZ',
      aircraftType: 'XXXX',
      airport: 'CDG',
      routeType: 'unknown',
    }),
    DEFAULT_TURNAROUND_PROFILE,
  );
});

test('computeAvailableTurnaround subtracts taxi-in from scheduled slack', () => {
  assert.equal(
    computeAvailableTurnaround({
      previousLandingUtc: '2026-06-16T10:42:00Z',
      nextScheduledDepartureUtc: '2026-06-16T12:20:00Z',
      taxiInMin: 8,
    }),
    90,
  );
});

test('computeInheritedDelayRange flags high rotation risk when turnaround is below minimum', () => {
  const inherited = computeInheritedDelayRange({
    previousLandingUtc: '2026-06-16T12:05:00Z',
    nextScheduledDepartureUtc: '2026-06-16T12:20:00Z',
    taxiInMin: 8,
    turnaroundProfile: DEFAULT_TURNAROUND_PROFILE,
  });

  assert.equal(inherited.min, 28);
  assert.equal(inherited.median, 38);
  assert.equal(inherited.max, 48);
  assert.equal(inherited.riskLevel, 'HIGH');
});

test('computeInheritedDelayRange never returns negative delay and marks long turnarounds as low risk', () => {
  const inherited = computeInheritedDelayRange({
    previousLandingUtc: '2026-06-16T10:42:00Z',
    nextScheduledDepartureUtc: '2026-06-16T12:20:00Z',
    taxiInMin: 8,
    turnaroundProfile: DEFAULT_TURNAROUND_PROFILE,
  });

  assert.equal(inherited.min, 0);
  assert.equal(inherited.median, 0);
  assert.equal(inherited.max, 0);
  assert.equal(inherited.riskLevel, 'LOW');
});

test('computeInheritedDelayRange returns zero-confidence output when previous landing is missing', () => {
  const inherited = computeInheritedDelayRange({
    previousLandingUtc: null,
    nextScheduledDepartureUtc: '2026-06-16T12:20:00Z',
    taxiInMin: 8,
    turnaroundProfile: DEFAULT_TURNAROUND_PROFILE,
  });

  assert.equal(inherited.confidence, 0);
  assert.equal(inherited.min, 0);
  assert.equal(inherited.median, 0);
  assert.equal(inherited.max, 0);
  assert.equal(inherited.riskLevel, 'UNKNOWN');
});

test('computeEarliestDepartureRange projects minimum, median, and p75 readiness', () => {
  const earliest = computeEarliestDepartureRange({
    previousLandingUtc: '2026-06-16T12:05:00Z',
    taxiInMin: 8,
    turnaroundProfile: DEFAULT_TURNAROUND_PROFILE,
  });

  assert.deepEqual(earliest, {
    minUtc: '2026-06-16T12:48:00.000Z',
    medianUtc: '2026-06-16T12:58:00.000Z',
    maxUtc: '2026-06-16T13:08:00.000Z',
    confidence: 0.4,
    source: 'fallback_default',
  });
});
