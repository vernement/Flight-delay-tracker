import assert from 'node:assert/strict';
import test from 'node:test';

import {
  fetchAircraftCurrentState,
  fetchAircraftRecentFlights,
  fetchFlightTrack,
  resolveAircraftForFlight,
  resolveFlightSchedule,
} from '../../src/services/flightDataProvider.js';
import {
  fetchAtfmContext,
  fetchComparableFlightsContext,
  fetchAirportDelayContext,
  fetchWeatherContext,
} from '../../src/services/contextProviders.js';

test('fixture providers resolve the AF1535 target flight and aircraft', async () => {
  const flight = await resolveFlightSchedule({
    flightNumber: 'AF1535',
    date: '2026-06-16',
    origin: 'CDG',
    destination: 'BER',
  });

  const aircraft = await resolveAircraftForFlight({
    flightNumber: 'AF1535',
    date: '2026-06-16',
  });

  assert.equal(flight.id, 'AF1535_2026-06-16_CDG_BER');
  assert.equal(flight.aircraftRegistration, 'F-HBLN');
  assert.equal(aircraft.registration, 'F-HBLN');
});

test('fixture providers also resolve the BER to CDG AF1535 scenario added for live MVP coverage', async () => {
  const flight = await resolveFlightSchedule({
    flightNumber: 'AF1535',
    date: '2026-06-18',
    origin: 'BER',
    destination: 'CDG',
  });

  const aircraft = await resolveAircraftForFlight({
    flightNumber: 'AF1535',
    date: '2026-06-18',
  });

  assert.equal(flight.id, 'AF1535_2026-06-18_BER_CDG');
  assert.equal(flight.aircraftRegistration, 'F-HBLM');
  assert.equal(aircraft.registration, 'F-HBLM');
});

test('recent aircraft flights are returned in schedule order before the target flight', async () => {
  const flights = await fetchAircraftRecentFlights({
    aircraftRegistration: 'F-HBLN',
    beforeUtc: '2026-06-16T12:20:00Z',
    limit: 6,
  });

  assert.equal(flights.length, 2);
  assert.equal(flights[0].flightNumber, 'AF7362');
  assert.equal(flights[1].flightNumber, 'AF7363');
});

test('fixture providers expose aircraft state and flight track summaries', async () => {
  const aircraftState = await fetchAircraftCurrentState({
    aircraftRegistration: 'F-HBLN',
  });
  const track = await fetchFlightTrack({
    flightInstanceId: 'AF1535_2026-06-16_CDG_BER',
  });

  assert.equal(aircraftState.available, true);
  assert.equal(track.available, true);
  assert.equal(track.points.length, 3);
});

test('context providers return available fixture contexts when known', async () => {
  const weather = await fetchWeatherContext({
    airport: 'CDG',
    fromUtc: '2026-06-16T06:00:00Z',
    toUtc: '2026-06-16T13:00:00Z',
  });
  const atfm = await fetchAtfmContext({
    origin: 'CDG',
    destination: 'BER',
    fromUtc: '2026-06-16T06:00:00Z',
    toUtc: '2026-06-16T13:00:00Z',
  });
  const airport = await fetchAirportDelayContext({
    airport: 'CDG',
    date: '2026-06-16',
  });
  const comparable = await fetchComparableFlightsContext({
    origin: 'CDG',
    destination: 'BER',
    airlineIata: 'AF',
    fromUtc: '2026-06-16T06:00:00Z',
    toUtc: '2026-06-16T13:00:00Z',
  });

  assert.equal(weather.available, true);
  assert.equal(atfm.available, true);
  assert.equal(airport.available, true);
  assert.equal(comparable.available, true);
});

test('context providers expose the BER to CDG fixture contexts', async () => {
  const weather = await fetchWeatherContext({
    airport: 'BER',
    fromUtc: '2026-06-18T10:00:00Z',
    toUtc: '2026-06-18T13:00:00Z',
  });
  const atfm = await fetchAtfmContext({
    origin: 'BER',
    destination: 'CDG',
    fromUtc: '2026-06-18T10:00:00Z',
    toUtc: '2026-06-18T13:00:00Z',
  });
  const airport = await fetchAirportDelayContext({
    airport: 'BER',
    date: '2026-06-18',
  });
  const comparable = await fetchComparableFlightsContext({
    origin: 'BER',
    destination: 'CDG',
    airlineIata: 'AF',
    fromUtc: '2026-06-18T10:00:00Z',
    toUtc: '2026-06-18T13:00:00Z',
  });

  assert.equal(weather.available, true);
  assert.equal(atfm.available, true);
  assert.equal(airport.available, true);
  assert.equal(comparable.available, true);
});

test('context providers degrade gracefully to unavailable responses', async () => {
  const weather = await fetchWeatherContext({
    airport: 'XXX',
    fromUtc: '2026-06-16T06:00:00Z',
    toUtc: '2026-06-16T13:00:00Z',
  });
  const atfm = await fetchAtfmContext({
    origin: 'XXX',
    destination: 'YYY',
    fromUtc: '2026-06-16T06:00:00Z',
    toUtc: '2026-06-16T13:00:00Z',
  });

  assert.deepEqual(weather, {
    available: false,
    confidence: 0,
    warnings: ['source_unavailable'],
  });
  assert.deepEqual(atfm, {
    available: false,
    confidence: 0,
    warnings: ['source_unavailable'],
  });
});
