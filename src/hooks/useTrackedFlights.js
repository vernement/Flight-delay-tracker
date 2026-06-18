import { useEffect, useState, useTransition } from 'react';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { buildFlightDelayCollectionPath, FLIGHT_DELAY_APP_ID } from '../lib/firestorePaths.js';
import { createDemoTrackedFlight, getDemoTrackedFlights } from '../lib/demoData.js';
import { auth, db, firebaseEnabled, functions } from '../lib/firebaseClient.js';
import { mapFirebaseActionError, resolveCallableUserSession } from '../lib/firebaseLiveSupport.js';
import { buildTrackedFlightRecord } from '../lib/trackedFlightRecord.js';
import { buildClientPreviewAnalysis } from '../lib/analysisPreview.js';

function upsertTrackedFlight(trackedFlights, nextTrackedFlight) {
  const index = trackedFlights.findIndex((flight) => flight.id === nextTrackedFlight.id);
  if (index === -1) {
    return [nextTrackedFlight, ...trackedFlights];
  }

  const nextTrackedFlights = trackedFlights.slice();
  nextTrackedFlights[index] = {
    ...nextTrackedFlights[index],
    ...nextTrackedFlight,
  };
  return nextTrackedFlights;
}

export function useTrackedFlights() {
  const [trackedFlights, setTrackedFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!firebaseEnabled) {
      setTrackedFlights(getDemoTrackedFlights());
      setLoading(false);
      return undefined;
    }

    let unsubscribeSnapshot = () => {};
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      try {
        setLoading(true);
        const activeUser = user ?? (await resolveCallableUserSession({
          firebaseEnabled,
          auth,
          signInAnonymouslyFn: signInAnonymously,
        }));
        const trackedFlightsRef = collection(db, buildFlightDelayCollectionPath(FLIGHT_DELAY_APP_ID, 'tracked_flights'));
        const trackedFlightsQuery = query(trackedFlightsRef, where('uid', '==', activeUser.uid));

        unsubscribeSnapshot();
        unsubscribeSnapshot = onSnapshot(
          trackedFlightsQuery,
          (snapshot) => {
            const nextTrackedFlights = snapshot.docs
              .map((document) => ({
                id: document.id,
                ...document.data(),
              }))
              .sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));

            setTrackedFlights((currentTrackedFlights) =>
              nextTrackedFlights.map((trackedFlight) => {
                const cachedMatch = currentTrackedFlights.find((currentFlight) => currentFlight.id === trackedFlight.id);
                return trackedFlight.analysis
                  ? trackedFlight
                  : cachedMatch?.analysis
                  ? {
                      ...trackedFlight,
                      analysis: cachedMatch.analysis,
                    }
                  : trackedFlight;
              }),
            );
            setLoading(false);
            setError(null);
          },
          (snapshotError) => {
            setError(snapshotError.message || 'Unable to subscribe to tracked flights.');
            setLoading(false);
          },
        );
      } catch (authError) {
        setError(authError.message || 'Unable to initialize Firebase auth.');
        setLoading(false);
      }
    });

    return () => {
      unsubscribeSnapshot();
      unsubscribeAuth();
    };
  }, []);

  async function buildLocalAnalysisSnapshot({ flightNumber, date, origin, destination }) {
    return buildClientPreviewAnalysis({
      flightNumber,
      date,
      origin,
      destination,
    });
  }

  async function createTrackedFlight(payload) {
    if (!firebaseEnabled) {
      const trackedFlight = createDemoTrackedFlight(payload);
      startTransition(() => {
        setTrackedFlights((currentTrackedFlights) => upsertTrackedFlight(currentTrackedFlights, trackedFlight));
      });
      return {
        trackedFlightId: trackedFlight.id,
        trackedFlight,
        analysis: trackedFlight.analysis,
      };
    }

    try {
      const activeUser = await resolveCallableUserSession({
        firebaseEnabled,
        auth,
        signInAnonymouslyFn: signInAnonymously,
      });
      const trackedFlight = buildTrackedFlightRecord({
        uid: activeUser.uid,
        payload,
      });
      await setDoc(
        doc(db, buildFlightDelayCollectionPath(FLIGHT_DELAY_APP_ID, 'tracked_flights'), trackedFlight.id),
        trackedFlight,
      );
      let analysis = null;
      try {
        analysis = await buildLocalAnalysisSnapshot(payload);
      } catch {
        analysis = null;
      }
      let hydratedTrackedFlight = analysis
        ? {
            ...trackedFlight,
            analysis,
          }
        : trackedFlight;
      try {
        const refreshTrackedFlightCallable = httpsCallable(functions, 'refreshTrackedFlight');
        const response = await refreshTrackedFlightCallable({ trackedFlightId: trackedFlight.id });
        analysis = response.data.analysis ?? analysis;
        hydratedTrackedFlight = {
          ...response.data.trackedFlight,
          ...(analysis ? { analysis } : {}),
        };
      } catch {
        hydratedTrackedFlight = hydratedTrackedFlight;
      }
      startTransition(() => {
        setTrackedFlights((currentTrackedFlights) => upsertTrackedFlight(currentTrackedFlights, hydratedTrackedFlight));
      });
      return {
        trackedFlightId: trackedFlight.id,
        trackedFlight: hydratedTrackedFlight,
        analysis,
      };
    } catch (error) {
      throw new Error(mapFirebaseActionError(error, 'Unable to create tracked flight.'));
    }
  }

  async function refreshTrackedFlight(trackedFlightId) {
    if (!firebaseEnabled) {
      let nextResponse = null;
      startTransition(() => {
        setTrackedFlights((currentTrackedFlights) =>
          currentTrackedFlights.map((trackedFlight) => {
            if (trackedFlight.id !== trackedFlightId) {
              return trackedFlight;
            }

            const refreshedTrackedFlight = {
              ...trackedFlight,
              analysis: trackedFlight.analysis ?? createDemoTrackedFlight(trackedFlight).analysis,
              lastAnalysisRunId: trackedFlight.lastAnalysisRunId ?? 'demo-analysis-run',
            };
            nextResponse = {
              trackedFlight: refreshedTrackedFlight,
              analysisRun: {
                id: refreshedTrackedFlight.lastAnalysisRunId,
              },
              analysis: refreshedTrackedFlight.analysis,
            };
            return refreshedTrackedFlight;
          }),
        );
      });
      return nextResponse;
    }

    const trackedFlight = trackedFlights.find((flight) => flight.id === trackedFlightId) ?? null;
    let localAnalysis = null;
    if (trackedFlight) {
      try {
        localAnalysis = await buildLocalAnalysisSnapshot({
          flightNumber: trackedFlight.flightNumber,
          date: trackedFlight.date,
          origin: trackedFlight.origin,
          destination: trackedFlight.destination,
        });
        startTransition(() => {
          setTrackedFlights((currentTrackedFlights) =>
            upsertTrackedFlight(currentTrackedFlights, {
              ...trackedFlight,
              analysis: localAnalysis,
            }),
          );
        });
      } catch {
        localAnalysis = null;
      }
    }

    try {
      await resolveCallableUserSession({
        firebaseEnabled,
        auth,
        signInAnonymouslyFn: signInAnonymously,
      });
      const refreshTrackedFlightCallable = httpsCallable(functions, 'refreshTrackedFlight');
      const response = await refreshTrackedFlightCallable({ trackedFlightId });
      startTransition(() => {
        setTrackedFlights((currentTrackedFlights) =>
          upsertTrackedFlight(currentTrackedFlights, {
            ...response.data.trackedFlight,
            analysis: response.data.analysis ?? localAnalysis,
          }),
        );
      });
      return response.data;
    } catch (error) {
      if (localAnalysis && trackedFlight) {
        return {
          trackedFlight: {
            ...trackedFlight,
            analysis: localAnalysis,
          },
          analysis: localAnalysis,
          analysisRun: null,
        };
      }
      throw new Error(mapFirebaseActionError(error, 'Unable to refresh tracked flight.'));
    }
  }

  async function archiveTrackedFlight(trackedFlightId) {
    if (!firebaseEnabled) {
      startTransition(() => {
        setTrackedFlights((currentTrackedFlights) =>
          currentTrackedFlights.map((trackedFlight) =>
            trackedFlight.id === trackedFlightId
              ? {
                  ...trackedFlight,
                  status: 'archived',
                }
              : trackedFlight,
          ),
        );
      });
      return {
        trackedFlightId,
      };
    }

    try {
      const activeUser = await resolveCallableUserSession({
        firebaseEnabled,
        auth,
        signInAnonymouslyFn: signInAnonymously,
      });
      const trackedFlightRef = doc(db, buildFlightDelayCollectionPath(FLIGHT_DELAY_APP_ID, 'tracked_flights'), trackedFlightId);
      const archivedAt = new Date().toISOString().replace('.000Z', 'Z');
      await updateDoc(trackedFlightRef, {
        uid: activeUser.uid,
        status: 'archived',
        archivedAt,
      });
      const response = {
        trackedFlightId,
        trackedFlight: {
          id: trackedFlightId,
          uid: activeUser.uid,
          status: 'archived',
          archivedAt,
        },
      };
      startTransition(() => {
        setTrackedFlights((currentTrackedFlights) =>
          upsertTrackedFlight(currentTrackedFlights, response.trackedFlight),
        );
      });
      return response;
    } catch (error) {
      throw new Error(mapFirebaseActionError(error, 'Unable to archive tracked flight.'));
    }
  }

  return {
    trackedFlights,
    loading: loading || isPending,
    error,
    mode: firebaseEnabled ? 'firebase' : 'demo',
    createTrackedFlight,
    refreshTrackedFlight,
    archiveTrackedFlight,
  };
}
