import { clampNumber } from '../domains/timeDomain.js';
import { buildFlightInstanceId, normalizeFlightNumber } from '../domains/flightIdentityDomain.js';
import {
  computeCauseScores,
  computeObservedDepartureDelay,
  deriveVerdict,
} from '../domains/delayAttributionDomain.js';
import {
  buildRotationChain,
  computeChainPropagation,
  findRootDelayCandidate,
} from '../domains/rotationChainDomain.js';
import {
  fetchAircraftCurrentState,
  fetchAircraftRecentFlights,
  fetchFlightTrack,
  listFixtureFlights,
  resolveAircraftForFlight,
  resolveFlightSchedule,
} from './flightDataProvider.js';
import {
  fetchAirportDelayContext,
  fetchAtfmContext,
  fetchComparableFlightsContext,
  fetchWeatherContext,
} from './contextProviders.js';

function formatDelayMinutes(value) {
  const rounded = Math.max(0, Math.round(Number(value) || 0));
  return `+${rounded} min`;
}

function formatDelayRange(range) {
  return `+${Math.max(0, Math.round(Number(range.min) || 0))} a +${Math.max(0, Math.round(Number(range.max) || 0))} min`;
}

function deriveDelayRiskLabel(node, verdict) {
  if ((node.inheritedDelayRange?.median ?? 0) >= 25 || verdict.code === 'ROTATION_DOMINANT') {
    return 'eleve';
  }
  if ((node.inheritedDelayRange?.median ?? 0) >= 10) {
    return 'modere';
  }
  return 'faible';
}

function buildRotationContext(chainWithPropagation) {
  const targetNode = chainWithPropagation.at(-1);
  const previousNode = chainWithPropagation.at(-2);
  const availableTurnaroundMin = Number(targetNode?.inheritedDelayRange?.availableTurnaroundMin);
  const turnaroundShortScore = Number.isFinite(availableTurnaroundMin)
    ? clampNumber((35 - availableTurnaroundMin) / 35, 0, 1, 0)
    : 0;
  const previousAircraftLateScore = clampNumber(
    Math.max(
      (previousNode?.observedDepartureDelayMin ?? 0) / 30,
      (targetNode?.inheritedDelayRange?.median ?? 0) / 45,
    ),
    0,
    1,
    0,
  );
  const chainPropagationScore = clampNumber(
    Math.max(
      ...(chainWithPropagation.map((node) => (node.primaryDelayRange?.median ?? 0) / 30)),
    ),
    0,
    1,
    0,
  );

  return {
    available: true,
    inheritedDelayRange: targetNode?.inheritedDelayRange ?? { min: 0, median: 0, max: 0 },
    previousAircraftLateScore,
    turnaroundShortScore,
    chainPropagationScore,
  };
}

function describeRootCause(rootCandidate) {
  if (!rootCandidate) {
    return 'donnees insuffisantes';
  }

  const atfm = Number(rootCandidate.causeScores?.atfm) || 0;
  const weather = Number(rootCandidate.causeScores?.weather) || 0;

  if (atfm >= 0.55 && weather >= 0.55) {
    return 'ATFM ou meteo sur le vol precedent';
  }
  if (atfm >= 0.55) {
    return 'ATFM probable sur le vol precedent';
  }
  if (weather >= 0.55) {
    return 'meteo probable sur le vol precedent';
  }

  return 'retard primaire precedent encore non tranche';
}

function describeImmediateCause(verdict, targetNode) {
  if (verdict.code === 'ROTATION_DOMINANT' || (targetNode.inheritedDelayRange?.median ?? 0) >= 15) {
    return 'avion prevu en retard sur rotation precedente';
  }
  if (verdict.code === 'ATC_VERY_PLAUSIBLE' || verdict.code === 'ATC_PARTIAL') {
    return "explication ATC compatible avec les signaux disponibles";
  }
  if (verdict.code === 'WEATHER_DOMINANT') {
    return 'conditions meteo compatibles avec une part importante du retard';
  }
  return 'donnees publiques encore insuffisantes';
}

function describeChainCause(node) {
  const atfm = Number(node.causeScores?.atfm) || 0;
  const weather = Number(node.causeScores?.weather) || 0;
  if (atfm >= 0.55 && weather >= 0.55) {
    return 'ATFM / meteo';
  }
  if (atfm >= 0.55) {
    return 'ATFM';
  }
  if (weather >= 0.55) {
    return 'meteo';
  }
  if ((node.inheritedDelayRange?.median ?? 0) >= 15) {
    return 'rotation precedente';
  }
  return 'indeterminee';
}

function buildChainRows(chainWithPropagation) {
  return chainWithPropagation.map((node) => ({
    flightNumber: node.flight.flightNumber,
    origin: node.flight.origin,
    destination: node.flight.destination,
    inheritedDelayLabel:
      node.index === chainWithPropagation.length - 1
        ? `retard herite prevu : ${formatDelayRange(node.inheritedDelayRange)}`
        : `retard herite : ${formatDelayRange(node.inheritedDelayRange)}`,
    primaryDelayLabel: `retard primaire estime : ${formatDelayRange(node.primaryDelayRange)}`,
    causeLabel: `cause probable : ${describeChainCause(node)}`,
  }));
}

function createUnavailableContext() {
  return {
    available: false,
    confidence: 0,
    warnings: ['source_unavailable'],
  };
}

function buildUnavailableAnalysis({ flightNumber, date, origin, destination, reason }) {
  const normalizedFlightNumber = normalizeFlightNumber(flightNumber);
  const normalizedOrigin = String(origin ?? '').trim().toUpperCase() || 'UNK';
  const normalizedDestination = String(destination ?? '').trim().toUpperCase() || 'UNK';
  const targetFlight = {
    id: buildFlightInstanceId({
      flightNumber: normalizedFlightNumber,
      date,
      origin: normalizedOrigin,
      destination: normalizedDestination,
    }),
    flightNumber: normalizedFlightNumber,
    origin: normalizedOrigin,
    destination: normalizedDestination,
    airlineIata: normalizedFlightNumber.slice(0, 2),
    airlineIcao: `${normalizedFlightNumber.slice(0, 2)}X`,
    scheduledDepartureUtc: null,
    scheduledArrivalUtc: null,
    estimatedDepartureUtc: null,
    estimatedArrivalUtc: null,
    actualTakeoffUtc: null,
    actualLandingUtc: null,
    aircraftRegistration: null,
    aircraftIcao24: null,
    status: 'unknown',
    sourceRefs: ['fixture:coverage-unavailable'],
    confidence: 0,
  };
  const warnings = [reason];
  const unavailableRange = {
    min: 0,
    median: 0,
    max: 0,
    confidence: 0,
  };

  return {
    targetFlight,
    aircraft: null,
    recentFlights: [],
    track: createUnavailableContext(),
    chain: [],
    rootCandidate: null,
    contexts: {
      weatherContext: createUnavailableContext(),
      atfmContext: createUnavailableContext(),
      airportContext: createUnavailableContext(),
      comparableFlightsContext: createUnavailableContext(),
    },
    attribution: {
      observedDepartureDelayMin: 0,
      inheritedDelayMin: unavailableRange,
      primaryDelayMin: unavailableRange,
      causeScores: {
        atfm: 0,
        weather: 0,
        rotation: 0,
        airlineHandling: 0,
        airportCongestion: 0,
        technical: 0,
        crew: 0,
        unknown: 1,
      },
      evidenceLevel: 'E',
      warnings,
      dataCompleteness: {
        tooWeak: true,
        schedule: false,
        aircraftRegistration: false,
        adsbTrack: false,
        previousRotations: false,
        weather: false,
        atfmContext: false,
      },
    },
    verdict: {
      code: 'UNKNOWN',
      evidenceLevel: 'E',
      explanation: 'Les donnees publiques actuellement branchees au MVP ne couvrent pas encore ce vol.',
    },
    summary: {
      headline: `Flight ${normalizedFlightNumber} ${normalizedOrigin} -> ${normalizedDestination}`,
      delayRiskLabel: 'indetermine',
      delayRangeLabel: '+0 a +0 min',
      immediateCauseLabel: 'analyse MVP indisponible pour ce vol hors couverture fixture',
      rootCauseLabel: 'aucune conclusion fiable sans source compatible pour ce vol',
      evidenceLabel: 'E',
      warnings,
      chainRows: [
        {
          flightNumber: normalizedFlightNumber,
          origin: normalizedOrigin,
          destination: normalizedDestination,
          inheritedDelayLabel: 'retard herite prevu : +0 a +0 min',
          primaryDelayLabel: 'retard primaire estime : +0 a +0 min',
          causeLabel: 'cause probable : couverture fixture MVP indisponible',
        },
      ],
    },
  };
}

export async function analyzeFlight({ flightNumber, date, origin, destination }) {
  const targetFlight = await resolveFlightSchedule({ flightNumber, date, origin, destination });
  if (!targetFlight) {
    return buildUnavailableAnalysis({
      flightNumber,
      date,
      origin,
      destination,
      reason: 'fixture_coverage_unavailable_for_requested_flight',
    });
  }

  const aircraft = await resolveAircraftForFlight({ flightNumber, date });
  const currentAircraftState = await fetchAircraftCurrentState({
    aircraftRegistration: aircraft?.registration,
    aircraftIcao24: aircraft?.icao24,
  });
  const track = await fetchFlightTrack({
    flightInstanceId: targetFlight.id,
  });
  const recentFlights = await fetchAircraftRecentFlights({
    aircraftRegistration: aircraft?.registration,
    aircraftIcao24: aircraft?.icao24,
    beforeUtc: targetFlight.scheduledDepartureUtc,
    limit: 6,
  });

  const rotationChain = buildRotationChain({
    targetFlight,
    knownFlights: recentFlights,
    maxDepth: 4,
  });
  const chainWithPropagation = computeChainPropagation(rotationChain);
  const rootCandidate = findRootDelayCandidate(chainWithPropagation);
  const targetNode = chainWithPropagation.at(-1);

  const weatherContext = await fetchWeatherContext({
    airport: targetFlight.origin,
    fromUtc: targetFlight.scheduledDepartureUtc,
    toUtc: targetFlight.scheduledArrivalUtc,
  });
  const atfmContext = await fetchAtfmContext({
    origin: targetFlight.origin,
    destination: targetFlight.destination,
    routeHint: `${targetFlight.origin}-${targetFlight.destination}`,
    fromUtc: targetFlight.scheduledDepartureUtc,
    toUtc: targetFlight.scheduledArrivalUtc,
  });
  const airportContext = await fetchAirportDelayContext({
    airport: targetFlight.origin,
    date,
  });
  const comparableFlightsContext = await fetchComparableFlightsContext({
    origin: targetFlight.origin,
    destination: targetFlight.destination,
    airlineIata: targetFlight.airlineIata,
    fromUtc: targetFlight.scheduledDepartureUtc,
    toUtc: targetFlight.scheduledArrivalUtc,
  });

  const rotationContext = buildRotationContext(chainWithPropagation);
  const attribution = computeCauseScores({
    flight: {
      aircraftAvailableButDepartureLate:
        currentAircraftState.available && (targetNode.observedDepartureDelayMin ?? 0) > 0 ? 0 : 0,
      abnormalGroundTimeScore: rotationContext.turnaroundShortScore > 0.7 ? 0.3 : 0.1,
    },
    rotationContext,
    atfmContext,
    weatherContext,
    airportContext,
    comparableFlightsContext,
  });
  const verdict = deriveVerdict({
    causeScores: attribution.causeScores,
    evidenceLevel: attribution.evidenceLevel,
    dataCompleteness: {
      ...attribution.dataCompleteness,
      inheritedDelayMedian: targetNode.inheritedDelayRange?.median ?? 0,
    },
  });

  const summary = {
    headline: `Flight ${targetFlight.flightNumber} ${targetFlight.origin} -> ${targetFlight.destination}`,
    delayRiskLabel: deriveDelayRiskLabel(targetNode, verdict),
    delayRangeLabel: formatDelayRange(targetNode.inheritedDelayRange),
    immediateCauseLabel: describeImmediateCause(verdict, targetNode),
    rootCauseLabel: describeRootCause(rootCandidate),
    evidenceLabel: attribution.evidenceLevel,
    warnings: attribution.warnings,
    chainRows: buildChainRows(chainWithPropagation),
  };

  return {
    targetFlight,
    aircraft,
    recentFlights,
    track,
    chain: chainWithPropagation,
    rootCandidate,
    contexts: {
      weatherContext,
      atfmContext,
      airportContext,
      comparableFlightsContext,
    },
    attribution: {
      ...attribution,
      observedDepartureDelayMin: computeObservedDepartureDelay({
        scheduledDepartureUtc: targetFlight.scheduledDepartureUtc,
        actualTakeoffUtc: targetFlight.actualTakeoffUtc,
        estimatedTakeoffUtc: targetFlight.estimatedTakeoffUtc,
      }),
      inheritedDelayMin: targetNode.inheritedDelayRange,
      primaryDelayMin: targetNode.primaryDelayRange,
    },
    verdict,
    summary,
  };
}

export async function buildFixtureIngestPreview() {
  const flights = await listFixtureFlights();
  const chain = computeChainPropagation(flights);
  return {
    counts: {
      flightInstances: flights.length,
      aircraftRotations: Math.max(0, flights.length - 1),
      delayAttributions: chain.length,
    },
    flights,
    chain,
  };
}
