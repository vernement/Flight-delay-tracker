import { useEffect, useState, useTransition } from 'react';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

import { buildFlightDelayCollectionPath, FLIGHT_DELAY_APP_ID } from '../lib/firestorePaths.js';
import { createDemoTrackedFlight, getDemoTrackedFlights } from '../lib/demoData.js';
import { auth, db, firebaseEnabled, functions } from '../lib/firebaseClient.js';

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
        const activeUser = user ?? (await signInAnonymously(auth)).user;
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
                return cachedMatch?.analysis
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

    const createTrackedFlightCallable = httpsCallable(functions, 'createTrackedFlight');
    const response = await createTrackedFlightCallable(payload);
    startTransition(() => {
      setTrackedFlights((currentTrackedFlights) => upsertTrackedFlight(currentTrackedFlights, response.data.trackedFlight));
    });
    return response.data;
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

    const refreshTrackedFlightCallable = httpsCallable(functions, 'refreshTrackedFlight');
    const response = await refreshTrackedFlightCallable({ trackedFlightId });
    startTransition(() => {
      setTrackedFlights((currentTrackedFlights) =>
        upsertTrackedFlight(currentTrackedFlights, {
          ...response.data.trackedFlight,
          analysis: response.data.analysis,
        }),
      );
    });
    return response.data;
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

    const archiveTrackedFlightCallable = httpsCallable(functions, 'archiveTrackedFlight');
    const response = await archiveTrackedFlightCallable({ trackedFlightId });
    startTransition(() => {
      setTrackedFlights((currentTrackedFlights) =>
        upsertTrackedFlight(currentTrackedFlights, response.data.trackedFlight),
      );
    });
    return response.data;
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
