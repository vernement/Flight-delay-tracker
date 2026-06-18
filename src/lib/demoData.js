import { buildFlightInstanceId, normalizeFlightNumber } from '../domains/flightIdentityDomain.js';

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function buildTrackedFlightId(uid, flightNumber, date, origin, destination) {
  return `${uid}__${buildFlightInstanceId({ flightNumber, date, origin, destination })}`;
}

const demoAnalysis = {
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
    id: 'demo-analysis-run',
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

const demoTrackedFlightId = buildTrackedFlightId('demo-user', 'AF1535', '2026-06-16', 'CDG', 'BER');

export const demoTrackedFlights = [
  {
    id: demoTrackedFlightId,
    uid: 'demo-user',
    flightNumber: 'AF1535',
    date: '2026-06-16',
    origin: 'CDG',
    destination: 'BER',
    createdAt: '2026-06-18T12:00:00Z',
    alertThresholdMin: 15,
    notifyOnlyIfDelayLikely: true,
    status: 'active',
    lastAnalysisRunId: 'demo-analysis-run',
    analysis: clone(demoAnalysis),
  },
  {
    id: buildTrackedFlightId('demo-user', 'KL1412', '2026-06-16', 'AMS', 'CDG'),
    uid: 'demo-user',
    flightNumber: 'KL1412',
    date: '2026-06-16',
    origin: 'AMS',
    destination: 'CDG',
    createdAt: '2026-06-18T12:05:00Z',
    alertThresholdMin: 10,
    notifyOnlyIfDelayLikely: true,
    status: 'active',
    lastAnalysisRunId: null,
    analysis: null,
  },
];

export function createDemoTrackedFlight(payload) {
  const flightNumber = normalizeFlightNumber(payload.flightNumber);
  const origin = String(payload.origin || 'UNK').trim().toUpperCase();
  const destination = String(payload.destination || 'UNK').trim().toUpperCase();
  const id = buildTrackedFlightId('demo-user', flightNumber, payload.date, origin, destination);
  const analysis =
    flightNumber === 'AF1535'
      ? clone(demoAnalysis)
      : {
          targetFlight: {
            id: buildFlightInstanceId({ flightNumber, date: payload.date, origin, destination }),
            flightNumber,
            origin,
            destination,
          },
          summary: {
            headline: `Flight ${flightNumber} ${origin} -> ${destination}`,
            delayRiskLabel: 'indetermine',
            delayRangeLabel: '+0 a +15 min',
            immediateCauseLabel: 'donnees publiques encore insuffisantes',
            rootCauseLabel: 'niveau de preuve trop faible',
            evidenceLabel: 'E',
            warnings: ['demo_fallback'],
            chainRows: [
              {
                flightNumber,
                origin,
                destination,
                inheritedDelayLabel: 'retard herite prevu : +0 a +15 min',
                primaryDelayLabel: 'retard primaire estime : +0 a +15 min',
                causeLabel: 'cause probable : indeterminee',
              },
            ],
          },
          verdict: {
            code: 'UNKNOWN',
            evidenceLevel: 'E',
            explanation: 'Les donnees publiques disponibles ne suffisent pas a trancher.',
          },
          attribution: {
            causeScores: {
              atfm: 0.12,
              weather: 0.11,
              rotation: 0.18,
              airlineHandling: 0.16,
              airportCongestion: 0.14,
              technical: 0.08,
              crew: 0.05,
              unknown: 0.72,
            },
          },
          contexts: {
            weatherContext: { available: false },
            atfmContext: { available: false },
            airportContext: { available: false },
            comparableFlightsContext: { available: false },
          },
          analysisRun: {
            id: 'demo-analysis-generic',
            dataCompleteness: {
              schedule: true,
              aircraftRegistration: false,
              adsbTrack: false,
              previousRotations: false,
              weather: false,
              atfmContext: false,
            },
          },
        };

  return {
    id,
    uid: 'demo-user',
    flightNumber,
    date: payload.date,
    origin,
    destination,
    createdAt: new Date().toISOString().replace('.000Z', 'Z'),
    alertThresholdMin: Number(payload.alertThresholdMin) || 15,
    notifyOnlyIfDelayLikely: payload.notifyOnlyIfDelayLikely ?? true,
    status: 'active',
    lastAnalysisRunId: analysis.analysisRun?.id ?? 'demo-analysis',
    analysis,
  };
}

export function getDemoTrackedFlights() {
  return clone(demoTrackedFlights);
}
