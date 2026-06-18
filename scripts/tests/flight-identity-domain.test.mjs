import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildFlightInstanceId,
  extractAirlineIata,
  extractNumericFlightPart,
  normalizeCallsign,
  normalizeFlightNumber,
} from '../../src/domains/flightIdentityDomain.js';

test('normalizeFlightNumber trims spaces and uppercases lowercase input', () => {
  assert.equal(normalizeFlightNumber('af 1535'), 'AF1535');
  assert.equal(normalizeFlightNumber(' af1535 '), 'AF1535');
});

test('extractors return the airline and numeric portions', () => {
  assert.equal(extractAirlineIata('AF1535'), 'AF');
  assert.equal(extractNumericFlightPart('AF1535'), '1535');
});

test('normalizeFlightNumber rejects invalid identifiers', () => {
  assert.throws(() => normalizeFlightNumber('1535'), /invalid flight number/i);
  assert.throws(() => normalizeFlightNumber('AF'), /invalid flight number/i);
});

test('buildFlightInstanceId tolerates missing origin or destination', () => {
  assert.equal(
    buildFlightInstanceId({ flightNumber: 'af 1535', date: '2026-06-16' }),
    'AF1535_2026-06-16_UNK_UNK',
  );
  assert.equal(
    buildFlightInstanceId({
      flightNumber: 'AF1535',
      date: '2026-06-16',
      origin: 'cdg',
      destination: 'ber',
    }),
    'AF1535_2026-06-16_CDG_BER',
  );
});

test('buildFlightInstanceId rejects invalid dates', () => {
  assert.throws(
    () => buildFlightInstanceId({ flightNumber: 'AF1535', date: '2026-02-30' }),
    /invalid date/i,
  );
});

test('normalizeCallsign uppercases and removes spaces', () => {
  assert.equal(normalizeCallsign('afr 1535'), 'AFR1535');
});
