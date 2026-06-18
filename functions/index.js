import { analyzeFlight } from '../src/services/flightAnalysisService.js';
import { buildFlightInstanceId, normalizeFlightNumber } from '../src/domains/flightIdentityDomain.js';
import { diffMinutes, formatUtc, isValidDateKey } from '../src/domains/timeDomain.js';
import { FLIGHT_DELAY_APP_ID, buildFlightDelayDocPath } from '../src/lib/firestorePaths.js';

class FallbackHttpsError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

let firebaseOnCall = null;
let FirebaseHttpsError = FallbackHttpsError;
let firebaseSetGlobalOptions = null;

try {
  const httpsModule = await import('firebase-functions/v2/https');
  const optionsModule = await import('firebase-functions/v2/options');
  firebaseOnCall = httpsModule.onCall;
  FirebaseHttpsError = httpsModule.HttpsError;
  firebaseSetGlobalOptions = optionsModule.setGlobalOptions;
} catch {
  firebaseOnCall = null;
}

if (firebaseSetGlobalOptions) {
  firebaseSetGlobalOptions({ region: 'europe-west1' });
}

function createCallable(handler) {
  if (!firebaseOnCall) {
    return handler;
  }

  return firebaseOnCall({ region: 'europe-west1' }, handler);
}

function createError(code, message) {
  return new FirebaseHttpsError(code, message);
}

function assertAuthenticated(auth) {
  if (!auth?.uid) {
    throw createError('unauthenticated', 'Unauthenticated request');
  }

  return auth.uid;
}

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

function createTrackedFlightId({ uid, flightNumber, date, origin, destination }) {
  const flightInstanceId = buildFlightInstanceId({
    flightNumber,
    date,
    origin,
    destination,
  });
  return `${uid}__${flightInstanceId}`;
}

function createAnalysisRunId(trackedFlightId, createdAt) {
  const compactTime = String(createdAt).replace(/[^0-9A-Z]/gi, '');
  return `${trackedFlightId}__${compactTime}`;
}

function buildTrackedFlightRecord({ uid, payload, createdAt }) {
  const flightNumber = normalizeFlightNumber(payload.flightNumber);
  const origin = normalizeAirport(payload.origin);
  const destination = normalizeAirport(payload.destination);

  if (!isValidDateKey(payload.date)) {
    throw createError('invalid-argument', 'Invalid date');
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

function buildAnalysisRunRecord({ trackedFlightId, analysis, createdAt }) {
  const dataCompleteness = {
    schedule: Boolean(analysis.targetFlight?.scheduledDepartureUtc && analysis.targetFlight?.scheduledArrivalUtc),
    aircraftRegistration: Boolean(analysis.aircraft?.registration),
    adsbTrack: Boolean(analysis.track?.available),
    previousRotations: analysis.chain.length > 1,
    weather: Boolean(analysis.contexts.weatherContext?.available),
    atfmContext: Boolean(analysis.contexts.atfmContext?.available),
  };
  const missingCritical = !dataCompleteness.schedule || !dataCompleteness.aircraftRegistration;
  const missingContext = !dataCompleteness.weather || !dataCompleteness.atfmContext;

  return {
    id: createAnalysisRunId(trackedFlightId, createdAt),
    trackedFlightId,
    targetFlightId: analysis.targetFlight.id,
    createdAt,
    status: missingCritical ? 'failed' : missingContext ? 'partial' : 'success',
    dataCompleteness,
    warnings: analysis.summary.warnings,
    error: null,
  };
}

function buildFlightInstanceDocuments(analysis) {
  return analysis.chain.map((node) => ({
    path: buildFlightDelayDocPath(FLIGHT_DELAY_APP_ID, 'flight_instances', node.flight.id),
    data: {
      ...node.flight,
      observedDepartureDelayMin: node.observedDepartureDelayMin,
      inheritedDelayRange: node.inheritedDelayRange,
      primaryDelayRange: node.primaryDelayRange,
    },
  }));
}

function buildRotationDocuments(analysis) {
  const documents = [];

  for (let index = 1; index < analysis.chain.length; index += 1) {
    const previousNode = analysis.chain[index - 1];
    const nextNode = analysis.chain[index];
    documents.push({
      path: buildFlightDelayDocPath(
        FLIGHT_DELAY_APP_ID,
        'aircraft_rotations',
        `${previousNode.flight.id}__${nextNode.flight.id}`,
      ),
      data: {
        id: `${previousNode.flight.id}__${nextNode.flight.id}`,
        aircraftRegistration: nextNode.flight.aircraftRegistration,
        previousFlightId: previousNode.flight.id,
        nextFlightId: nextNode.flight.id,
        previousActualLandingUtc: previousNode.flight.actualLandingUtc ?? previousNode.flight.estimatedArrivalUtc ?? null,
        nextScheduledDepartureUtc: nextNode.flight.scheduledDepartureUtc,
        estimatedTaxiInMin: 8,
        minimumTurnaroundMin: 35,
        medianTurnaroundMin: 45,
        p75TurnaroundMin: 55,
        availableTurnaroundMin: nextNode.inheritedDelayRange.availableTurnaroundMin ?? null,
        inheritedDelayMinP10: nextNode.inheritedDelayRange.min,
        inheritedDelayMinMedian: nextNode.inheritedDelayRange.median,
        inheritedDelayMinP75: nextNode.inheritedDelayRange.max,
        confidence: nextNode.inheritedDelayRange.confidence ?? 0,
      },
    });
  }

  return documents;
}

function buildDelayAttributionDocument(analysis) {
  const targetFlight = analysis.targetFlight;
  return {
    path: buildFlightDelayDocPath(FLIGHT_DELAY_APP_ID, 'delay_attributions', targetFlight.id),
    data: {
      flightId: targetFlight.id,
      observedDepartureDelayMin: analysis.attribution.observedDepartureDelayMin,
      observedArrivalDelayMin: Math.max(
        0,
        diffMinutes(
          targetFlight.scheduledArrivalUtc,
          targetFlight.actualLandingUtc ?? targetFlight.estimatedArrivalUtc,
          0,
        ),
      ),
      inheritedDelayMin: analysis.attribution.inheritedDelayMin,
      primaryDelayMin: analysis.attribution.primaryDelayMin,
      causeScores: analysis.attribution.causeScores,
      rootCauseCandidate: {
        flightId: analysis.rootCandidate?.flight.id ?? null,
        cause: analysis.summary.rootCauseLabel,
        evidenceLevel: analysis.summary.evidenceLabel,
        explanation: analysis.verdict.explanation,
      },
    },
  };
}

async function createDefaultStore() {
  try {
    const appModule = await import('firebase-admin/app');
    const firestoreModule = await import('firebase-admin/firestore');

    if (!appModule.getApps().length) {
      appModule.initializeApp();
    }

    const db = firestoreModule.getFirestore();
    return {
      async getDocument(path) {
        const snapshot = await db.doc(path).get();
        return snapshot.exists ? snapshot.data() : null;
      },
      async setDocument(path, data) {
        await db.doc(path).set(data);
        return data;
      },
      async updateDocument(path, patch) {
        await db.doc(path).set(patch, { merge: true });
        const snapshot = await db.doc(path).get();
        return snapshot.data();
      },
    };
  } catch {
    throw createError(
      'failed-precondition',
      'Firestore backend unavailable. Install firebase-admin and firebase-functions to run callables.',
    );
  }
}

async function resolveStore(overrides) {
  return overrides?.store ?? createDefaultStore();
}

async function loadOwnedTrackedFlight({ trackedFlightId, uid, store }) {
  const path = buildFlightDelayDocPath(FLIGHT_DELAY_APP_ID, 'tracked_flights', trackedFlightId);
  const trackedFlight = await store.getDocument(path);

  if (!trackedFlight) {
    throw createError('not-found', 'Tracked flight not found');
  }
  if (trackedFlight.uid !== uid) {
    throw createError('permission-denied', 'Tracked flight does not belong to this user');
  }

  return { path, trackedFlight };
}

async function persistAnalysisArtifacts({ trackedFlightPath, trackedFlightId, analysis, createdAt, store }) {
  const analysisRun = buildAnalysisRunRecord({ trackedFlightId, analysis, createdAt });
  const flightDocuments = buildFlightInstanceDocuments(analysis);
  const rotationDocuments = buildRotationDocuments(analysis);
  const delayAttributionDocument = buildDelayAttributionDocument(analysis);

  for (const document of [...flightDocuments, ...rotationDocuments, delayAttributionDocument]) {
    await store.setDocument(document.path, document.data);
  }

  await store.setDocument(
    buildFlightDelayDocPath(FLIGHT_DELAY_APP_ID, 'analysis_runs', analysisRun.id),
    analysisRun,
  );
  await store.updateDocument(trackedFlightPath, {
    lastAnalysisRunId: analysisRun.id,
    updatedAt: createdAt,
  });

  return analysisRun;
}

export async function createTrackedFlightHandler(request, overrides = {}) {
  const uid = assertAuthenticated(request.auth);
  const store = await resolveStore(overrides);
  const createdAt = resolveNowIso(overrides.nowIso);
  const trackedFlight = buildTrackedFlightRecord({
    uid,
    payload: request.data ?? {},
    createdAt,
  });
  const path = buildFlightDelayDocPath(FLIGHT_DELAY_APP_ID, 'tracked_flights', trackedFlight.id);

  await store.setDocument(path, trackedFlight);

  return {
    appId: FLIGHT_DELAY_APP_ID,
    trackedFlightId: trackedFlight.id,
    trackedFlight,
  };
}

export async function analyzeTrackedFlightHandler(request, overrides = {}) {
  const uid = assertAuthenticated(request.auth);
  const store = await resolveStore(overrides);
  const trackedFlightId = String(request.data?.trackedFlightId || '').trim();
  if (!trackedFlightId) {
    throw createError('invalid-argument', 'trackedFlightId is required');
  }

  const { path: trackedFlightPath, trackedFlight } = await loadOwnedTrackedFlight({
    trackedFlightId,
    uid,
    store,
  });
  const createdAt = resolveNowIso(overrides.nowIso);
  const analysis = await analyzeFlight({
    flightNumber: trackedFlight.flightNumber,
    date: trackedFlight.date,
    origin: trackedFlight.origin,
    destination: trackedFlight.destination,
  });
  const analysisRun = await persistAnalysisArtifacts({
    trackedFlightPath,
    trackedFlightId,
    analysis,
    createdAt,
    store,
  });

  return {
    appId: FLIGHT_DELAY_APP_ID,
    trackedFlightId,
    trackedFlight: {
      ...trackedFlight,
      lastAnalysisRunId: analysisRun.id,
      updatedAt: createdAt,
    },
    analysisRun,
    analysis,
  };
}

export async function refreshTrackedFlightHandler(request, overrides = {}) {
  return analyzeTrackedFlightHandler(request, overrides);
}

export async function archiveTrackedFlightHandler(request, overrides = {}) {
  const uid = assertAuthenticated(request.auth);
  const store = await resolveStore(overrides);
  const trackedFlightId = String(request.data?.trackedFlightId || '').trim();
  if (!trackedFlightId) {
    throw createError('invalid-argument', 'trackedFlightId is required');
  }

  const { path: trackedFlightPath, trackedFlight } = await loadOwnedTrackedFlight({
    trackedFlightId,
    uid,
    store,
  });
  const archivedAt = resolveNowIso(overrides.nowIso);
  const nextTrackedFlight = {
    ...trackedFlight,
    status: 'archived',
    archivedAt,
  };

  await store.updateDocument(trackedFlightPath, {
    status: 'archived',
    archivedAt,
  });

  return {
    appId: FLIGHT_DELAY_APP_ID,
    trackedFlightId,
    trackedFlight: nextTrackedFlight,
  };
}

export const createTrackedFlight = createCallable(createTrackedFlightHandler);
export const analyzeTrackedFlight = createCallable(analyzeTrackedFlightHandler);
export const refreshTrackedFlight = createCallable(refreshTrackedFlightHandler);
export const archiveTrackedFlight = createCallable(archiveTrackedFlightHandler);
