import assert from 'node:assert/strict';
import test from 'node:test';

import {
  clampNumber,
  diffMinutes,
  formatUtc,
  isValidDateKey,
  parseIsoUtc,
} from '../../src/domains/timeDomain.js';

test('parseIsoUtc rejects invalid timestamps', () => {
  assert.equal(parseIsoUtc('not-a-date'), null);
  assert.equal(parseIsoUtc('2026-02-30T00:00:00Z'), null);
});

test('diffMinutes returns positive and negative deltas', () => {
  assert.equal(diffMinutes('2026-06-16T12:00:00Z', '2026-06-16T12:25:00Z'), 25);
  assert.equal(diffMinutes('2026-06-16T12:25:00Z', '2026-06-16T12:00:00Z'), -25);
});

test('diffMinutes falls back to zero when a date is missing', () => {
  assert.equal(diffMinutes(undefined, '2026-06-16T12:25:00Z'), 0);
  assert.equal(diffMinutes('2026-06-16T12:25:00Z', null), 0);
});

test('formatUtc serializes valid inputs and ignores invalid ones', () => {
  assert.equal(formatUtc('2026-06-16T12:20:00Z'), '2026-06-16T12:20:00.000Z');
  assert.equal(formatUtc('invalid'), null);
});

test('clampNumber uses bounds and fallback', () => {
  assert.equal(clampNumber(12, 0, 10, 3), 10);
  assert.equal(clampNumber(-2, 0, 10, 3), 0);
  assert.equal(clampNumber(Number.NaN, 0, 10, 3), 3);
});

test('isValidDateKey accepts real YYYY-MM-DD dates only', () => {
  assert.equal(isValidDateKey('2026-06-16'), true);
  assert.equal(isValidDateKey('2026-02-30'), false);
  assert.equal(isValidDateKey('16-06-2026'), false);
});
