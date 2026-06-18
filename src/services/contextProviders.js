import { loadAtfmFixture, loadWeatherFixture } from './fixtureStore.js';

function unavailableContext() {
  return {
    available: false,
    confidence: 0,
    warnings: ['source_unavailable'],
  };
}

export async function fetchWeatherContext({ airport }) {
  const fixture = await loadWeatherFixture();
  return fixture.weatherContexts.find((entry) => entry.key === String(airport || '').toUpperCase()) ?? unavailableContext();
}

export async function fetchAtfmContext({ origin, destination, fromUtc }) {
  const fixture = await loadAtfmFixture();
  const date = String(fromUtc || '').slice(0, 10);
  const key = `${String(origin || '').toUpperCase()}_${String(destination || '').toUpperCase()}_${date}`;
  return fixture.atfmContexts.find((entry) => entry.key === key) ?? unavailableContext();
}

export async function fetchAirportDelayContext({ airport, date }) {
  const fixture = await loadWeatherFixture();
  const key = `${String(airport || '').toUpperCase()}_${date}`;
  return fixture.airportDelayContexts.find((entry) => entry.key === key) ?? unavailableContext();
}

export async function fetchComparableFlightsContext({ origin, destination, airlineIata, fromUtc }) {
  const fixture = await loadAtfmFixture();
  const date = String(fromUtc || '').slice(0, 10);
  const key = `${String(origin || '').toUpperCase()}_${String(destination || '').toUpperCase()}_${String(airlineIata || '').toUpperCase()}_${date}`;
  return fixture.comparableFlightsContexts.find((entry) => entry.key === key) ?? unavailableContext();
}
