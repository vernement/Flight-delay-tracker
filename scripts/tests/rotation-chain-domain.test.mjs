import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildRotationChain,
  computeChainPropagation,
  findRootDelayCandidate,
} from '../../src/domains/rotationChainDomain.js';

test('a four-flight chain identifies the first primary delay as the root candidate', () => {
  const knownFlights = [
    {
      flightNumber: 'AF7360',
      date: '2026-06-16',
      origin: 'CDG',
      destination: 'MRS',
      scheduledDepartureUtc: '2026-06-16T06:00:00Z',
      actualTakeoffUtc: '2026-06-16T06:30:00Z',
      scheduledArrivalUtc: '2026-06-16T07:10:00Z',
      actualLandingUtc: '2026-06-16T07:40:00Z',
      aircraftRegistration: 'F-HBLN',
      causeScores: { atfm: 0.8 },
    },
    {
      flightNumber: 'AF7361',
      date: '2026-06-16',
      origin: 'MRS',
      destination: 'CDG',
      scheduledDepartureUtc: '2026-06-16T08:10:00Z',
      actualTakeoffUtc: '2026-06-16T08:45:00Z',
      scheduledArrivalUtc: '2026-06-16T09:20:00Z',
      actualLandingUtc: '2026-06-16T09:55:00Z',
      aircraftRegistration: 'F-HBLN',
    },
    {
      flightNumber: 'AF7362',
      date: '2026-06-16',
      origin: 'CDG',
      destination: 'LYS',
      scheduledDepartureUtc: '2026-06-16T10:25:00Z',
      actualTakeoffUtc: '2026-06-16T10:55:00Z',
      scheduledArrivalUtc: '2026-06-16T11:35:00Z',
      actualLandingUtc: '2026-06-16T12:05:00Z',
      aircraftRegistration: 'F-HBLN',
    },
  ];

  const targetFlight = {
    flightNumber: 'AF1535',
    date: '2026-06-16',
    origin: 'CDG',
    destination: 'BER',
    scheduledDepartureUtc: '2026-06-16T12:20:00Z',
    estimatedTakeoffUtc: '2026-06-16T12:55:00Z',
    aircraftRegistration: 'F-HBLN',
  };

  const chain = buildRotationChain({
    targetFlight,
    knownFlights,
    maxDepth: 4,
  });

  assert.equal(chain.length, 4);
  assert.equal(chain[0].flightNumber, 'AF7360');
  assert.equal(chain[3].flightNumber, 'AF1535');

  const propagated = computeChainPropagation(chain);
  const root = findRootDelayCandidate(propagated);

  assert.equal(root.flight.flightNumber, 'AF7360');
  assert.ok(propagated[3].inheritedDelayRange.median >= 25);
  assert.equal(propagated[0].primaryDelayRange.median, 30);
});
