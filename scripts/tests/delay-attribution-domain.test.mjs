import assert from 'node:assert/strict';
import test from 'node:test';

import {
  computeCauseScores,
  computeObservedDepartureDelay,
  computePrimaryDelayRange,
  deriveVerdict,
} from '../../src/domains/delayAttributionDomain.js';

test('computeObservedDepartureDelay prefers actual takeoff then estimated takeoff', () => {
  assert.equal(
    computeObservedDepartureDelay({
      scheduledDepartureUtc: '2026-06-16T12:20:00Z',
      actualTakeoffUtc: '2026-06-16T12:42:00Z',
      estimatedTakeoffUtc: '2026-06-16T12:55:00Z',
    }),
    22,
  );

  assert.equal(
    computeObservedDepartureDelay({
      scheduledDepartureUtc: '2026-06-16T12:20:00Z',
      estimatedTakeoffUtc: '2026-06-16T12:55:00Z',
    }),
    35,
  );
});

test('computePrimaryDelayRange clamps at zero when inherited delay exceeds observed delay', () => {
  assert.deepEqual(
    computePrimaryDelayRange({
      observedDepartureDelayMin: 18,
      inheritedDelayRange: { min: 15, median: 25, max: 35 },
    }),
    { min: 0, median: 0, max: 3 },
  );
});

test('rotation score stays low when the incoming aircraft was effectively on time', () => {
  const attribution = computeCauseScores({
    flight: {
      aircraftAvailableButDepartureLate: 1,
      abnormalGroundTimeScore: 0.2,
    },
    rotationContext: {
      available: true,
      previousAircraftLateScore: 0.1,
      turnaroundShortScore: 0.1,
      chainPropagationScore: 0.1,
      inheritedDelayRange: { min: 0, median: 2, max: 4 },
    },
    atfmContext: { available: false },
    weatherContext: { available: false },
    airportContext: { available: true, congestionScore: 0.1 },
    comparableFlightsContext: { available: true, airlinePatternScore: 0.2, delayedShareScore: 0.15 },
  });

  assert.ok(attribution.causeScores.rotation < 0.3);
});

test('missing weather still yields a verdict but degrades evidence level', () => {
  const attribution = computeCauseScores({
    flight: {
      aircraftAvailableButDepartureLate: 0,
      abnormalGroundTimeScore: 0,
    },
    rotationContext: {
      available: true,
      previousAircraftLateScore: 0.9,
      turnaroundShortScore: 0.8,
      chainPropagationScore: 0.9,
      inheritedDelayRange: { min: 20, median: 28, max: 36 },
    },
    atfmContext: {
      available: true,
      presenceScore: 0.8,
      causeCompatibilityScore: 0.7,
      timingCompatibilityScore: 0.8,
      comparableFlightsDelayedScore: 0.6,
      strongPublicContextMatch: true,
    },
    weatherContext: { available: false },
    airportContext: { available: true, congestionScore: 0.2 },
    comparableFlightsContext: { available: true, delayedShareScore: 0.6, airlinePatternScore: 0.1 },
  });

  const verdict = deriveVerdict({
    causeScores: attribution.causeScores,
    evidenceLevel: attribution.evidenceLevel,
    dataCompleteness: {
      ...attribution.dataCompleteness,
      inheritedDelayMedian: 28,
    },
  });

  assert.equal(attribution.evidenceLevel, 'C');
  assert.notEqual(verdict.code, 'UNKNOWN');
});

test('missing ATFM context does not crash the attribution flow', () => {
  const attribution = computeCauseScores({
    flight: {
      aircraftAvailableButDepartureLate: 0,
      abnormalGroundTimeScore: 0,
    },
    rotationContext: {
      available: true,
      previousAircraftLateScore: 0.9,
      turnaroundShortScore: 0.9,
      chainPropagationScore: 0.8,
      inheritedDelayRange: { min: 18, median: 24, max: 30 },
    },
    atfmContext: { available: false },
    weatherContext: {
      available: true,
      departureImpactScore: 0.2,
      arrivalImpactScore: 0.1,
      enrouteImpactScore: 0.1,
      weatherAtfmCompatibilityScore: 0.2,
    },
    airportContext: { available: true, congestionScore: 0.1 },
    comparableFlightsContext: { available: false },
  });

  assert.equal(attribution.causeScores.atfm, 0);
  assert.ok(['C', 'D'].includes(attribution.evidenceLevel));
});

test('deriveVerdict returns UNKNOWN when completeness is too weak', () => {
  const verdict = deriveVerdict({
    causeScores: {
      atfm: 0.9,
      weather: 0.2,
      rotation: 0.1,
      airlineHandling: 0.1,
      airportCongestion: 0.1,
      technical: 0.1,
      crew: 0.1,
      unknown: 0.2,
    },
    evidenceLevel: 'E',
    dataCompleteness: { tooWeak: true, inheritedDelayMedian: 0 },
  });

  assert.equal(verdict.code, 'UNKNOWN');
  assert.equal(verdict.evidenceLevel, 'E');
});
