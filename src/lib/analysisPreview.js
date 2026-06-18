import { buildFlightInstanceId, normalizeFlightNumber } from '../domains/flightIdentityDomain.js';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const supportedPreviewAnalysis = {
  targetFlight: {
    id: 'AF1535_2026-06-16_CDG_BER',
    flightNumber: 'AF1535',
    origin: 'CDG',
    destination: 'BER',
  },
  summary: {
    headline: 'Flight AF1535 CDG -> BER',
    delayRiskLabel: 'eleve',
    delayRangeLabel: '+25 a +45 min',
    immediateCauseLabel: 'avion prevu en retard sur rotation precedente',
    rootCauseLabel: 'ATFM ou meteo sur le vol precedent',
    evidenceLabel: 'C',
    warnings: [],
    chainRows: [
      {
        flightNumber: 'AF7362',
        origin: 'CDG',
        destination: 'LYS',
        inheritedDelayLabel: 'retard herite : +0 a +0 min',
        primaryDelayLabel: 'retard primaire estime : +28 a +28 min',
        causeLabel: 'cause probable : ATFM / meteo',
      },
      {
        flightNumber: 'AF7363',
        origin: 'LYS',
        destination: 'CDG',
        inheritedDelayLabel: 'retard herite : +0 a +0 min',
        primaryDelayLabel: 'retard primaire estime : +22 a +22 min',
        causeLabel: 'cause probable : indeterminee',
      },
      {
        flightNumber: 'AF1535',
        origin: 'CDG',
        destination: 'BER',
        inheritedDelayLabel: 'retard herite prevu : +25 a +45 min',
        primaryDelayLabel: 'retard primaire estime : +0 a +10 min',
        causeLabel: 'cause probable : rotation precedente',
      },
    ],
  },
  verdict: {
    code: 'ROTATION_DOMINANT',
    evidenceLevel: 'C',
    explanation: 'La rotation precedente semble expliquer une part importante du retard.',
  },
  attribution: {
    causeScores: {
      atfm: 0.58,
      weather: 0.23,
      rotation: 0.81,
      airlineHandling: 0.18,
      airportCongestion: 0.31,
      technical: 0.06,
      crew: 0.03,
      unknown: 0.19,
    },
  },
  contexts: {
    weatherContext: { available: true },
    atfmContext: { available: true },
    airportContext: { available: true },
    comparableFlightsContext: { available: true },
  },
  analysisRun: {
    id: 'preview-analysis-run',
    dataCompleteness: {
      schedule: true,
      aircraftRegistration: true,
      adsbTrack: true,
      previousRotations: true,
      weather: true,
      atfmContext: true,
    },
  },
};

const supportedBerCdgPreviewAnalysis = {
  targetFlight: {
    id: 'AF1535_2026-06-18_BER_CDG',
    flightNumber: 'AF1535',
    origin: 'BER',
    destination: 'CDG',
  },
  summary: {
    headline: 'Flight AF1535 BER -> CDG',
    delayRiskLabel: 'eleve',
    delayRangeLabel: '+18 a +32 min',
    immediateCauseLabel: 'avion prevu en retard sur rotation precedente',
    rootCauseLabel: 'meteo probable sur le vol precedent',
    evidenceLabel: 'C',
    warnings: [],
    chainRows: [
      {
        flightNumber: 'AF9450',
        origin: 'CDG',
        destination: 'HAM',
        inheritedDelayLabel: 'retard herite : +0 a +0 min',
        primaryDelayLabel: 'retard primaire estime : +17 a +17 min',
        causeLabel: 'cause probable : meteo',
      },
      {
        flightNumber: 'AF9451',
        origin: 'HAM',
        destination: 'BER',
        inheritedDelayLabel: 'retard herite : +8 a +22 min',
        primaryDelayLabel: 'retard primaire estime : +10 a +20 min',
        causeLabel: 'cause probable : rotation precedente',
      },
      {
        flightNumber: 'AF1535',
        origin: 'BER',
        destination: 'CDG',
        inheritedDelayLabel: 'retard herite prevu : +18 a +32 min',
        primaryDelayLabel: 'retard primaire estime : +0 a +8 min',
        causeLabel: 'cause probable : rotation precedente',
      },
    ],
  },
  verdict: {
    code: 'ROTATION_DOMINANT',
    evidenceLevel: 'C',
    explanation: 'La rotation precedente semble expliquer une part importante du retard.',
  },
  attribution: {
    causeScores: {
      atfm: 0.16,
      weather: 0.59,
      rotation: 0.83,
      airlineHandling: 0.11,
      airportCongestion: 0.22,
      technical: 0.05,
      crew: 0.03,
      unknown: 0.18,
    },
  },
  contexts: {
    weatherContext: { available: true },
    atfmContext: { available: true },
    airportContext: { available: true },
    comparableFlightsContext: { available: true },
  },
  analysisRun: {
    id: 'preview-analysis-run-ber-cdg',
    dataCompleteness: {
      schedule: true,
      aircraftRegistration: true,
      adsbTrack: true,
      previousRotations: true,
      weather: true,
      atfmContext: true,
    },
  },
};

function buildUnsupportedPreviewAnalysis({ flightNumber, date, origin, destination }) {
  const normalizedFlightNumber = normalizeFlightNumber(flightNumber);
  const normalizedOrigin = String(origin ?? '').trim().toUpperCase() || 'UNK';
  const normalizedDestination = String(destination ?? '').trim().toUpperCase() || 'UNK';

  return {
    targetFlight: {
      id: buildFlightInstanceId({
        flightNumber: normalizedFlightNumber,
        date,
        origin: normalizedOrigin,
        destination: normalizedDestination,
      }),
      flightNumber: normalizedFlightNumber,
      origin: normalizedOrigin,
      destination: normalizedDestination,
    },
    summary: {
      headline: `Flight ${normalizedFlightNumber} ${normalizedOrigin} -> ${normalizedDestination}`,
      delayRiskLabel: 'indetermine',
      delayRangeLabel: '+0 a +0 min',
      immediateCauseLabel: 'analyse MVP indisponible pour ce vol hors couverture fixture',
      rootCauseLabel: 'aucune conclusion fiable sans source compatible pour ce vol',
      evidenceLabel: 'E',
      warnings: ['fixture_coverage_unavailable_for_requested_flight'],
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
    verdict: {
      code: 'UNKNOWN',
      evidenceLevel: 'E',
      explanation: 'Les donnees publiques actuellement branchees au MVP ne couvrent pas encore ce vol.',
    },
    attribution: {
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
    },
    contexts: {
      weatherContext: { available: false },
      atfmContext: { available: false },
      airportContext: { available: false },
      comparableFlightsContext: { available: false },
    },
    analysisRun: {
      id: 'preview-analysis-unavailable',
      dataCompleteness: {
        schedule: false,
        aircraftRegistration: false,
        adsbTrack: false,
        previousRotations: false,
        weather: false,
        atfmContext: false,
      },
    },
  };
}

export function buildClientPreviewAnalysis({ flightNumber, date, origin, destination }) {
  const normalizedFlightNumber = normalizeFlightNumber(flightNumber);
  const normalizedOrigin = String(origin ?? '').trim().toUpperCase() || 'UNK';
  const normalizedDestination = String(destination ?? '').trim().toUpperCase() || 'UNK';

  if (
    normalizedFlightNumber === 'AF1535'
    && date === '2026-06-16'
    && normalizedOrigin === 'CDG'
    && normalizedDestination === 'BER'
  ) {
    return clone(supportedPreviewAnalysis);
  }

  if (
    normalizedFlightNumber === 'AF1535'
    && date === '2026-06-18'
    && normalizedOrigin === 'BER'
    && normalizedDestination === 'CDG'
  ) {
    return clone(supportedBerCdgPreviewAnalysis);
  }

  return buildUnsupportedPreviewAnalysis({
    flightNumber: normalizedFlightNumber,
    date,
    origin: normalizedOrigin,
    destination: normalizedDestination,
  });
}
