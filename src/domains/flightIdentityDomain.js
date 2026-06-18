import { isValidDateKey } from './timeDomain.js';

const FLIGHT_NUMBER_REGEX = /^([A-Z]{2})(\d{1,4}[A-Z]?)$/;
const CALLSIGN_REGEX = /^[A-Z]{3}\d{1,4}[A-Z]?$/;
const AIRPORT_CODE_REGEX = /^[A-Z]{3,4}$/;

function normalizeCompactString(value) {
  return String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

function normalizeAirportCode(value) {
  const normalized = normalizeCompactString(value);
  return AIRPORT_CODE_REGEX.test(normalized) ? normalized : 'UNK';
}

export function normalizeFlightNumber(value) {
  const normalized = normalizeCompactString(value);
  if (!FLIGHT_NUMBER_REGEX.test(normalized)) {
    throw new TypeError('Invalid flight number');
  }

  return normalized;
}

export function extractAirlineIata(value) {
  return normalizeFlightNumber(value).slice(0, 2);
}

export function extractNumericFlightPart(value) {
  const match = normalizeFlightNumber(value).match(/\d+/);
  return match ? match[0] : '';
}

export function buildFlightInstanceId({ flightNumber, date, origin, destination }) {
  if (!isValidDateKey(date)) {
    throw new TypeError('Invalid date');
  }

  return [
    normalizeFlightNumber(flightNumber),
    date.trim(),
    normalizeAirportCode(origin),
    normalizeAirportCode(destination),
  ].join('_');
}

export function normalizeCallsign(value) {
  const normalized = normalizeCompactString(value);
  if (!CALLSIGN_REGEX.test(normalized)) {
    throw new TypeError('Invalid callsign');
  }

  return normalized;
}
