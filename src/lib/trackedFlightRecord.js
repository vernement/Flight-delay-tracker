import { buildFlightInstanceId, normalizeFlightNumber } from '../domains/flightIdentityDomain.js';
import { formatUtc, isValidDateKey } from '../domains/timeDomain.js';

function normalizeAirport(value) {
  return String(value ?? '').trim().toUpperCase() || undefined;
}

function resolveNowIso(nowIso) {
  const normalized = formatUtc(nowIso);
  if (normalized) {
    return normalized.replace('.000Z', 'Z');
  }

  return new Date().toISOString().replace('.000Z', 'Z');
}

export function createTrackedFlightId({ uid, flightNumber, date, origin, destination }) {
  const flightInstanceId = buildFlightInstanceId({
    flightNumber,
    date,
    origin,
    destination,
  });

  return `${uid}__${flightInstanceId}`;
}

export function buildTrackedFlightRecord({ uid, payload, createdAt = resolveNowIso() }) {
  const flightNumber = normalizeFlightNumber(payload.flightNumber);
  const origin = normalizeAirport(payload.origin);
  const destination = normalizeAirport(payload.destination);

  if (!uid) {
    throw new Error('Tracked flight creation requires a uid.');
  }

  if (!isValidDateKey(payload.date)) {
    throw new Error('Invalid date');
  }

  return {
    id: createTrackedFlightId({
      uid,
      flightNumber,
      date: payload.date,
      origin,
      destination,
    }),
    uid,
    flightNumber,
    date: payload.date,
    origin,
    destination,
    createdAt,
    alertThresholdMin: Number(payload.alertThresholdMin) || 15,
    notifyOnlyIfDelayLikely:
      payload.notifyOnlyIfDelayLikely === undefined ? true : Boolean(payload.notifyOnlyIfDelayLikely),
    status: 'active',
    lastAnalysisRunId: null,
  };
}
