const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const ISO_UTC_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

function normalizeIsoInput(value) {
  if (!value.includes('.')) {
    return value.replace(/Z$/, '.000Z');
  }

  const [base, fraction = ''] = value.split('.');
  const cleanFraction = fraction.replace(/Z$/, '');
  return `${base}.${cleanFraction.padEnd(3, '0').slice(0, 3)}Z`;
}

export function parseIsoUtc(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }

  if (typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!ISO_UTC_REGEX.test(trimmed)) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed.toISOString() === normalizeIsoInput(trimmed) ? parsed : null;
}

export function formatUtc(value) {
  const parsed = parseIsoUtc(value);
  return parsed ? parsed.toISOString() : null;
}

export function diffMinutes(a, b, fallback = 0) {
  const start = parseIsoUtc(a);
  const end = parseIsoUtc(b);
  if (!start || !end) {
    return fallback;
  }

  return Math.round((end.getTime() - start.getTime()) / 60000);
}

export function addMinutesUtc(value, minutes) {
  const parsed = parseIsoUtc(value);
  if (!parsed) {
    return null;
  }

  return new Date(parsed.getTime() + minutes * 60000).toISOString();
}

export function clampNumber(value, min, max, fallback = min) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, numericValue));
}

export function isValidDateKey(value) {
  if (typeof value !== 'string' || !DATE_KEY_REGEX.test(value.trim())) {
    return false;
  }

  const normalized = `${value.trim()}T00:00:00.000Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  return parsed.toISOString().slice(0, 10) === value.trim();
}
