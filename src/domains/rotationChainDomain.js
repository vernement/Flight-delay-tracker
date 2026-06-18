import { computeObservedDepartureDelay, computePrimaryDelayRange } from './delayAttributionDomain.js';
import { buildFlightInstanceId } from './flightIdentityDomain.js';
import { estimateTurnaroundProfile, computeInheritedDelayRange } from './turnaroundDomain.js';

function withFlightId(flight) {
  if (flight.id) {
    return flight;
  }

  const derivedDate = flight.date ?? String(flight.scheduledDepartureUtc ?? '').slice(0, 10);
  return {
    ...flight,
    id: buildFlightInstanceId({
      flightNumber: flight.flightNumber,
      date: derivedDate,
      origin: flight.origin,
      destination: flight.destination,
    }),
  };
}

function getPrimaryCauseStrength(causeScores = {}) {
  return Math.max(
    Number(causeScores.atfm) || 0,
    Number(causeScores.weather) || 0,
    Number(causeScores.airlineHandling) || 0,
    Number(causeScores.airportCongestion) || 0,
    Number(causeScores.technical) || 0,
    Number(causeScores.crew) || 0,
  );
}

export function buildRotationChain({
  targetFlight,
  knownFlights,
  maxDepth = 4,
}) {
  const target = withFlightId(targetFlight);
  const targetRegistration = target.aircraftRegistration ?? null;
  const dedupedFlights = new Map();

  for (const flight of [...(knownFlights ?? []), target]) {
    if (targetRegistration && flight.aircraftRegistration && flight.aircraftRegistration !== targetRegistration) {
      continue;
    }

    const normalized = withFlightId(flight);
    dedupedFlights.set(normalized.id, normalized);
  }

  const orderedFlights = [...dedupedFlights.values()].sort((left, right) =>
    String(left.scheduledDepartureUtc ?? '').localeCompare(String(right.scheduledDepartureUtc ?? '')),
  );

  const targetIndex = orderedFlights.findIndex((flight) => flight.id === target.id);
  if (targetIndex === -1) {
    return [target];
  }

  const startIndex = Math.max(0, targetIndex - Math.max(0, maxDepth - 1));
  return orderedFlights.slice(startIndex, targetIndex + 1);
}

export function computeChainPropagation(rotationChain) {
  const chain = Array.isArray(rotationChain) ? rotationChain : [];

  return chain.map((flight, index) => {
    const previousFlight = index > 0 ? chain[index - 1] : null;
    const turnaroundProfile = estimateTurnaroundProfile({
      airlineIata: flight.airlineIata,
      aircraftType: flight.aircraftType,
      airport: flight.origin,
      routeType: flight.routeType,
    });

    const inheritedDelayRange = previousFlight
      ? computeInheritedDelayRange({
          previousLandingUtc:
            previousFlight.actualLandingUtc
            ?? previousFlight.estimatedArrivalUtc
            ?? previousFlight.scheduledArrivalUtc
            ?? null,
          nextScheduledDepartureUtc: flight.scheduledDepartureUtc,
          taxiInMin: flight.estimatedTaxiInMin ?? 8,
          turnaroundProfile,
        })
      : {
          min: 0,
          median: 0,
          max: 0,
          availableTurnaroundMin: null,
          riskLevel: 'NONE',
          confidence: 1,
          source: 'chain_origin',
        };

    const observedDepartureDelayMin = computeObservedDepartureDelay({
      scheduledDepartureUtc: flight.scheduledDepartureUtc,
      actualTakeoffUtc: flight.actualTakeoffUtc,
      estimatedTakeoffUtc: flight.estimatedTakeoffUtc,
    });

    const primaryDelayRange = computePrimaryDelayRange({
      observedDepartureDelayMin,
      inheritedDelayRange,
    });

    return {
      id: flight.id,
      flight,
      index,
      observedDepartureDelayMin,
      inheritedDelayRange,
      primaryDelayRange,
      primaryDelayMedianMin: primaryDelayRange.median,
      causeScores: flight.causeScores ?? null,
    };
  });
}

export function findRootDelayCandidate(rotationChain) {
  const chain = Array.isArray(rotationChain) ? rotationChain : [];

  return chain.find((node) =>
    (node.primaryDelayRange?.median ?? 0) >= 10
    || getPrimaryCauseStrength(node.causeScores) >= 0.6,
  ) ?? null;
}
