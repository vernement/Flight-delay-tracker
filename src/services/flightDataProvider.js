import { buildFlightInstanceId, extractAirlineIata, extractNumericFlightPart } from '../domains/flightIdentityDomain.js';
import { loadFlightFixture } from './fixtureStore.js';

const AIRLINE_ICAO_BY_IATA = {
  AF: 'AFR',
};

function normalizeFlightRecord(record, fixture) {
  const flightNumber = String(record.flightNumber || '').toUpperCase();
  const airlineIata = extractAirlineIata(flightNumber);
  const airlineIcao = record.airlineIcao ?? AIRLINE_ICAO_BY_IATA[airlineIata] ?? `${airlineIata}X`;
  const date = String(record.scheduledDepartureUtc || '').slice(0, 10);

  return {
    id: buildFlightInstanceId({
      flightNumber,
      date,
      origin: record.origin,
      destination: record.destination,
    }),
    flightNumber,
    operationalCallsign: `${airlineIcao}${extractNumericFlightPart(flightNumber)}`,
    airlineIata,
    airlineIcao,
    origin: record.origin,
    destination: record.destination,
    scheduledDepartureUtc: record.scheduledDepartureUtc ?? null,
    scheduledArrivalUtc: record.scheduledArrivalUtc ?? null,
    estimatedDepartureUtc: record.estimatedDepartureUtc ?? null,
    estimatedArrivalUtc: record.estimatedArrivalUtc ?? null,
    estimatedTakeoffUtc: record.estimatedTakeoffUtc ?? null,
    actualTakeoffUtc: record.actualTakeoffUtc ?? null,
    actualLandingUtc: record.actualLandingUtc ?? null,
    aircraftRegistration: record.aircraftRegistration ?? fixture.aircraftRegistration ?? null,
    aircraftIcao24: record.aircraftIcao24 ?? fixture.aircraftIcao24 ?? null,
    status:
      record.actualLandingUtc ? 'landed'
      : record.actualTakeoffUtc ? 'active'
      : record.estimatedTakeoffUtc ? 'scheduled'
      : 'unknown',
    sourceRefs: ['fixture:af1535-chain'],
    confidence: 0.84,
    causeScores: record.causeScores ?? null,
  };
}

async function listFlights() {
  const fixture = await loadFlightFixture();
  return fixture.flights.map((record) => normalizeFlightRecord(record, fixture));
}

export async function resolveFlightSchedule({ flightNumber, date, origin, destination }) {
  const flights = await listFlights();
  const normalizedFlightNumber = String(flightNumber || '').toUpperCase().replace(/\s+/g, '');
  return (
    flights.find((flight) =>
      flight.flightNumber === normalizedFlightNumber
      && String(flight.scheduledDepartureUtc || '').startsWith(date)
      && (!origin || flight.origin === String(origin).toUpperCase())
      && (!destination || flight.destination === String(destination).toUpperCase()),
    ) ?? null
  );
}

export async function resolveAircraftForFlight({ flightNumber, date }) {
  const flight = await resolveFlightSchedule({ flightNumber, date });
  if (!flight) {
    return null;
  }

  return {
    registration: flight.aircraftRegistration,
    icao24: flight.aircraftIcao24,
    sourceRefs: ['fixture:af1535-chain'],
    confidence: flight.confidence,
  };
}

export async function fetchAircraftCurrentState({ aircraftRegistration, aircraftIcao24 }) {
  const fixture = await loadFlightFixture();
  if (
    fixture.aircraftRegistration !== aircraftRegistration
    && fixture.aircraftIcao24 !== aircraftIcao24
  ) {
    return {
      available: false,
      confidence: 0,
      warnings: ['source_unavailable'],
    };
  }

  return fixture.aircraftState;
}

export async function fetchAircraftRecentFlights({
  aircraftRegistration,
  aircraftIcao24,
  beforeUtc,
  limit = 6,
}) {
  const flights = await listFlights();
  return flights
    .filter((flight) =>
      (flight.aircraftRegistration === aircraftRegistration || flight.aircraftIcao24 === aircraftIcao24)
      && flight.scheduledDepartureUtc < beforeUtc,
    )
    .sort((left, right) => left.scheduledDepartureUtc.localeCompare(right.scheduledDepartureUtc))
    .slice(-Math.max(0, limit));
}

export async function fetchFlightTrack({ flightInstanceId }) {
  const fixture = await loadFlightFixture();
  return (
    fixture.tracks[flightInstanceId] ?? {
      available: false,
      confidence: 0,
      warnings: ['source_unavailable'],
    }
  );
}

export async function listFixtureFlights() {
  return listFlights();
}
