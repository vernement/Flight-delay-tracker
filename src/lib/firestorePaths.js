export const FLIGHT_DELAY_APP_ID = process.env.FLIGHT_DELAY_APP_ID?.trim() || 'flight-delay-chain-tracker';

export function buildFlightDelayBasePath(appId = FLIGHT_DELAY_APP_ID) {
  return ['flightDelay', appId].join('/');
}

export function buildFlightDelayDocPath(appId = FLIGHT_DELAY_APP_ID, collection, docId, ...rest) {
  return [buildFlightDelayBasePath(appId), collection, docId, ...rest].join('/');
}

export function buildFlightDelayCollectionPath(appId = FLIGHT_DELAY_APP_ID, collection) {
  return [buildFlightDelayBasePath(appId), collection].join('/');
}
