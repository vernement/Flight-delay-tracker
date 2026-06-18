import { useDeferredValue, useMemo, useState } from 'react';

import { FlightSearchCard } from '../components/FlightSearchCard.jsx';
import { TrackedFlightsList } from '../components/TrackedFlightsList.jsx';

export function TrackedPage({ trackedFlightsState, createTrackedFlight, refreshTrackedFlight, archiveTrackedFlight }) {
  const [searchValue, setSearchValue] = useState('');
  const deferredSearchValue = useDeferredValue(searchValue);

  const filteredTrackedFlights = useMemo(() => {
    const normalizedSearchValue = deferredSearchValue.trim().toUpperCase();
    if (!normalizedSearchValue) {
      return trackedFlightsState.trackedFlights;
    }

    return trackedFlightsState.trackedFlights.filter((trackedFlight) =>
      `${trackedFlight.flightNumber} ${trackedFlight.origin} ${trackedFlight.destination}`.includes(normalizedSearchValue),
    );
  }, [deferredSearchValue, trackedFlightsState.trackedFlights]);

  return (
    <div className="page-grid">
      <section className="page-column page-column-main">
        <FlightSearchCard onSubmit={createTrackedFlight} disabled={trackedFlightsState.loading && trackedFlightsState.mode === 'firebase'} />
      </section>
      <section className="page-column">
        <div className="surface-card list-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Tracked flights</p>
              <h2>Route-focused queue</h2>
            </div>
          </div>
          <label className="filter-field">
            <span>Filter</span>
            <input value={searchValue} onChange={(event) => setSearchValue(event.target.value.toUpperCase())} placeholder="AF1535" />
          </label>
          <TrackedFlightsList
            trackedFlights={filteredTrackedFlights}
            onRefresh={refreshTrackedFlight}
            onArchive={archiveTrackedFlight}
          />
        </div>
      </section>
    </div>
  );
}
