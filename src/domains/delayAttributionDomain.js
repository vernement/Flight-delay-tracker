import { clampNumber, diffMinutes } from './timeDomain.js';

export const EVIDENCE_LEVELS = {
  A: 'confirmed_flight_level_source',
  B: 'strong_public_context_match',
  C: 'plausible_aggregated_context',
  D: 'weak_indirect_signals',
  E: 'insufficient_or_conflicting_data',
};

const EVIDENCE_ORDER = ['A', 'B', 'C', 'D', 'E'];

function normalizeScore(value, fallback = 0) {
  return clampNumber(value, 0, 1, fallback);
}

function degradeEvidenceLevel(level, steps = 1) {
  const index = EVIDENCE_ORDER.indexOf(level);
  if (index === -1) {
    return 'E';
  }

  return EVIDENCE_ORDER[Math.min(EVIDENCE_ORDER.length - 1, index + steps)];
}

function determineEvidenceLevel({
  rotationAvailable,
  atfmAvailable,
  weatherAvailable,
  airportAvailable,
  comparableAvailable,
  strongPublicContextMatch,
  confirmedFlightLevelSource,
}) {
  const publicContextCount = [atfmAvailable, weatherAvailable, airportAvailable, comparableAvailable]
    .filter(Boolean)
    .length;

  let baseLevel = 'E';
  if (confirmedFlightLevelSource) {
    baseLevel = 'A';
  } else if (strongPublicContextMatch && publicContextCount >= 2) {
    baseLevel = 'B';
  } else if (publicContextCount >= 1) {
    baseLevel = 'C';
  } else if (rotationAvailable) {
    baseLevel = 'D';
  }

  if (baseLevel !== 'A' && (!atfmAvailable || !weatherAvailable) && baseLevel !== 'E') {
    return degradeEvidenceLevel(baseLevel);
  }

  return baseLevel;
}

export function computeObservedDepartureDelay({
  scheduledDepartureUtc,
  actualTakeoffUtc,
  estimatedTakeoffUtc,
}) {
  const takeoffUtc = actualTakeoffUtc ?? estimatedTakeoffUtc;
  return Math.max(0, diffMinutes(scheduledDepartureUtc, takeoffUtc, 0));
}

export function computePrimaryDelayRange({
  observedDepartureDelayMin,
  inheritedDelayRange,
}) {
  const observed = Math.max(0, Number(observedDepartureDelayMin) || 0);
  const inherited = inheritedDelayRange ?? {};

  return {
    min: Math.max(0, observed - (Number(inherited.max) || 0)),
    median: Math.max(0, observed - (Number(inherited.median) || 0)),
    max: Math.max(0, observed - (Number(inherited.min) || 0)),
  };
}

export function computeCauseScores({
  flight = {},
  rotationContext = {},
  atfmContext = {},
  weatherContext = {},
  airportContext = {},
  comparableFlightsContext = {},
}) {
  const rotationAvailable = rotationContext.available !== false;
  const atfmAvailable = atfmContext.available === true;
  const weatherAvailable = weatherContext.available === true;
  const airportAvailable = airportContext.available === true;
  const comparableAvailable = comparableFlightsContext.available === true;

  const warnings = [];
  if (!atfmAvailable) {
    warnings.push('atfm_unavailable');
  }
  if (!weatherAvailable) {
    warnings.push('weather_unavailable');
  }
  if (!airportAvailable) {
    warnings.push('airport_context_unavailable');
  }
  if (!comparableAvailable) {
    warnings.push('comparable_flights_unavailable');
  }

  const rotationScore = rotationAvailable
    ? normalizeScore(
        0.5 * normalizeScore(rotationContext.previousAircraftLateScore)
          + 0.3 * normalizeScore(rotationContext.turnaroundShortScore)
          + 0.2 * normalizeScore(rotationContext.chainPropagationScore),
      )
    : 0;

  const comparableFlightsDelayed = atfmContext.available
    ? atfmContext.comparableFlightsDelayedScore
    : comparableFlightsContext.delayedShareScore;

  const atfmScore = atfmAvailable
    ? normalizeScore(
        0.35 * normalizeScore(atfmContext.presenceScore)
          + 0.25 * normalizeScore(atfmContext.causeCompatibilityScore)
          + 0.20 * normalizeScore(comparableFlightsDelayed)
          + 0.20 * normalizeScore(atfmContext.timingCompatibilityScore),
      )
    : 0;

  const weatherScore = weatherAvailable
    ? normalizeScore(
        0.40 * normalizeScore(weatherContext.departureImpactScore)
          + 0.30 * normalizeScore(weatherContext.arrivalImpactScore)
          + 0.20 * normalizeScore(weatherContext.enrouteImpactScore)
          + 0.10 * normalizeScore(weatherContext.weatherAtfmCompatibilityScore),
      )
    : 0;

  const noAtfmNoWeather = atfmScore < 0.3 && weatherScore < 0.3 ? 1 : 0;
  const airlineHandlingScore = normalizeScore(
    0.35 * normalizeScore(flight.aircraftAvailableButDepartureLate)
      + 0.25 * noAtfmNoWeather
      + 0.20 * normalizeScore(comparableFlightsContext.airlinePatternScore)
      + 0.20 * normalizeScore(flight.abnormalGroundTimeScore),
  );

  const airportCongestion = airportAvailable
    ? normalizeScore(airportContext.congestionScore)
    : 0;
  const technical = normalizeScore(flight.technicalSignalScore);
  const crew = normalizeScore(flight.crewSignalScore);
  const dominantKnownScore = Math.max(
    rotationScore,
    atfmScore,
    weatherScore,
    airlineHandlingScore,
    airportCongestion,
    technical,
    crew,
  );
  const unknown = normalizeScore(
    ((warnings.length / 4) * 0.6) + ((1 - dominantKnownScore) * 0.4),
  );

  const evidenceLevel = determineEvidenceLevel({
    rotationAvailable,
    atfmAvailable,
    weatherAvailable,
    airportAvailable,
    comparableAvailable,
    strongPublicContextMatch:
      atfmContext.strongPublicContextMatch === true
      || weatherContext.strongPublicContextMatch === true,
    confirmedFlightLevelSource:
      atfmContext.confirmedFlightLevelSource === true
      || weatherContext.confirmedFlightLevelSource === true,
  });

  const dataCompleteness = {
    rotation: rotationAvailable,
    atfm: atfmAvailable,
    weather: weatherAvailable,
    airport: airportAvailable,
    comparableFlights: comparableAvailable,
    tooWeak:
      !rotationAvailable
      && !atfmAvailable
      && !weatherAvailable
      && !airportAvailable
      && !comparableAvailable,
  };

  return {
    causeScores: {
      atfm: atfmScore,
      weather: weatherScore,
      rotation: rotationScore,
      airlineHandling: airlineHandlingScore,
      airportCongestion,
      technical,
      crew,
      unknown,
    },
    evidenceLevel,
    dataCompleteness,
    warnings,
  };
}

export function deriveVerdict({
  causeScores = {},
  evidenceLevel = 'E',
  dataCompleteness = {},
}) {
  const rotationScore = normalizeScore(causeScores.rotation);
  const atfmScore = normalizeScore(causeScores.atfm);
  const weatherScore = normalizeScore(causeScores.weather);
  const airlineHandlingScore = normalizeScore(causeScores.airlineHandling);
  const inheritedDelayMedian = Math.max(0, Number(dataCompleteness.inheritedDelayMedian) || 0);

  let code = 'UNKNOWN';
  let explanation = 'Les donnees disponibles ne suffisent pas a trancher.';

  if (dataCompleteness.tooWeak) {
    code = 'UNKNOWN';
  } else if (rotationScore >= 0.75 && inheritedDelayMedian >= 15) {
    code = 'ROTATION_DOMINANT';
    explanation = 'La rotation precedente semble expliquer une part importante du retard.';
  } else if (atfmScore >= 0.75 && rotationScore < 0.5) {
    code = 'ATC_VERY_PLAUSIBLE';
    explanation = "L'explication ATC est compatible avec les signaux disponibles.";
  } else if (atfmScore >= 0.55 && rotationScore >= 0.5) {
    code = 'ATC_PARTIAL';
    explanation = "L'explication ATC est plausible mais probablement incomplete.";
  } else if (weatherScore >= 0.7) {
    code = 'WEATHER_DOMINANT';
    explanation = 'Les conditions meteo semblent dominer les signaux disponibles.';
  } else if (airlineHandlingScore >= 0.65) {
    code = 'AIRLINE_HANDLING_PLAUSIBLE';
    explanation = 'Un facteur compagnie ou handling reste plausible au vu des signaux disponibles.';
  } else if (atfmScore < 0.3) {
    code = 'ATC_WEAK';
    explanation = "L'explication ATC parait peu compatible avec les signaux disponibles.";
  }

  return {
    code,
    evidenceLevel,
    explanation,
  };
}
