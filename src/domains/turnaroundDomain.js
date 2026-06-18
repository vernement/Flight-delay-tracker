import { addMinutesUtc, clampNumber, diffMinutes, parseIsoUtc } from './timeDomain.js';

export const DEFAULT_TURNAROUND_PROFILE = Object.freeze({
  minimumMin: 35,
  medianMin: 45,
  p75Min: 55,
  confidence: 0.4,
  source: 'fallback_default',
});

function resolveTurnaroundProfile(profile) {
  return {
    ...DEFAULT_TURNAROUND_PROFILE,
    ...(profile ?? {}),
  };
}

export function estimateTurnaroundProfile() {
  return DEFAULT_TURNAROUND_PROFILE;
}

export function computeAvailableTurnaround({
  previousLandingUtc,
  nextScheduledDepartureUtc,
  taxiInMin = 8,
}) {
  if (!parseIsoUtc(previousLandingUtc) || !parseIsoUtc(nextScheduledDepartureUtc)) {
    return null;
  }

  return diffMinutes(
    previousLandingUtc,
    nextScheduledDepartureUtc,
    null,
  ) - clampNumber(taxiInMin, 0, 120, 8);
}

export function computeEarliestDepartureRange({
  previousLandingUtc,
  taxiInMin = 8,
  turnaroundProfile,
}) {
  const landing = parseIsoUtc(previousLandingUtc);
  const profile = resolveTurnaroundProfile(turnaroundProfile);
  const taxiMinutes = clampNumber(taxiInMin, 0, 120, 8);

  if (!landing) {
    return {
      minUtc: null,
      medianUtc: null,
      maxUtc: null,
      confidence: 0,
      source: profile.source,
    };
  }

  return {
    minUtc: addMinutesUtc(previousLandingUtc, taxiMinutes + profile.minimumMin),
    medianUtc: addMinutesUtc(previousLandingUtc, taxiMinutes + profile.medianMin),
    maxUtc: addMinutesUtc(previousLandingUtc, taxiMinutes + profile.p75Min),
    confidence: profile.confidence,
    source: profile.source,
  };
}

export function computeInheritedDelayRange({
  previousLandingUtc,
  nextScheduledDepartureUtc,
  taxiInMin = 8,
  turnaroundProfile,
}) {
  const profile = resolveTurnaroundProfile(turnaroundProfile);
  const availableTurnaroundMin = computeAvailableTurnaround({
    previousLandingUtc,
    nextScheduledDepartureUtc,
    taxiInMin,
  });

  if (!parseIsoUtc(previousLandingUtc) || !parseIsoUtc(nextScheduledDepartureUtc)) {
    return {
      min: 0,
      median: 0,
      max: 0,
      availableTurnaroundMin,
      riskLevel: 'UNKNOWN',
      confidence: 0,
      source: profile.source,
    };
  }

  const earliestDeparture = computeEarliestDepartureRange({
    previousLandingUtc,
    taxiInMin,
    turnaroundProfile: profile,
  });

  const min = Math.max(0, diffMinutes(nextScheduledDepartureUtc, earliestDeparture.minUtc, 0));
  const median = Math.max(0, diffMinutes(nextScheduledDepartureUtc, earliestDeparture.medianUtc, 0));
  const max = Math.max(0, diffMinutes(nextScheduledDepartureUtc, earliestDeparture.maxUtc, 0));

  let riskLevel = 'ELEVATED';
  if (availableTurnaroundMin === null) {
    riskLevel = 'UNKNOWN';
  } else if (availableTurnaroundMin < profile.minimumMin) {
    riskLevel = 'HIGH';
  } else if (availableTurnaroundMin > profile.p75Min) {
    riskLevel = 'LOW';
  } else if (availableTurnaroundMin >= profile.medianMin) {
    riskLevel = 'MEDIUM';
  }

  return {
    min,
    median,
    max,
    availableTurnaroundMin,
    riskLevel,
    confidence: profile.confidence,
    source: profile.source,
  };
}
