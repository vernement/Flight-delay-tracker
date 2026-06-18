import { useMemo } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';

import { FlightSearchCard } from './components/FlightSearchCard.jsx';
import { MethodologyPage } from './components/MethodologyPage.jsx';
import { TrackedFlightsList } from './components/TrackedFlightsList.jsx';
import { useTrackedFlights } from './hooks/useTrackedFlights.js';
import { FlightDetailPage } from './pages/FlightDetailPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { TrackedPage } from './pages/TrackedPage.jsx';

function HomePage({ trackedFlights, createTrackedFlight, refreshTrackedFlight, archiveTrackedFlight, mode, error, loading }) {
  const featuredFlight = trackedFlights.find((flight) => flight.analysis) ?? trackedFlights[0] ?? null;

  return (
    <div className="page-grid">
      <section className="page-column page-column-main">
        <div className="section-intro">
          <p className="eyebrow">Operational early warning</p>
          <h1>Follow the aircraft before your flight follows the delay.</h1>
          <p>
            The MVP looks at recent rotations, public context, and evidence level before it says anything about
            likely delay causes.
          </p>
        </div>
        <FlightSearchCard onSubmit={createTrackedFlight} disabled={loading && mode === 'firebase'} />
      </section>
      <section className="page-column">
        <div className="info-card">
          <h2>Current mode</h2>
          <p>{mode === 'firebase' ? 'Firebase live mode enabled' : 'Demo mode with fixture-backed analysis'}</p>
        </div>
        <div className="info-card">
          <h2>Live tracked flights</h2>
          <TrackedFlightsList
            trackedFlights={trackedFlights}
            currentFlightId={featuredFlight?.id ?? null}
            onRefresh={refreshTrackedFlight}
            onArchive={archiveTrackedFlight}
            compact
          />
        </div>
        {error ? (
          <div className="warning-card">
            <h2>Connectivity warning</h2>
            <p>{error}</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default function App() {
  const trackedFlightsState = useTrackedFlights();
  const { trackedFlights, createTrackedFlight, refreshTrackedFlight, archiveTrackedFlight } = trackedFlightsState;
  const activeCount = useMemo(
    () => trackedFlights.filter((flight) => flight.status !== 'archived').length,
    [trackedFlights],
  );

  return (
    <BrowserRouter>
      <div className="app-frame">
        <aside className="app-rail">
          <div className="rail-brand">
            <span className="brand-mark">FD</span>
            <div>
              <strong>Flight Delay</strong>
              <span>Chain Tracker</span>
            </div>
          </div>
          <nav className="rail-nav">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/tracked">Tracked</NavLink>
            <NavLink to="/methodology">Methodology</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
          <div className="rail-stats">
            <div>
              <span className="rail-stat-label">Tracked now</span>
              <strong>{activeCount}</strong>
            </div>
            <div>
              <span className="rail-stat-label">Evidence policy</span>
              <strong>Always explicit</strong>
            </div>
          </div>
        </aside>
        <div className="app-shell">
          <header className="topbar">
            <div>
              <p className="eyebrow">Rotation intelligence</p>
              <h1>Flight Delay Chain Tracker</h1>
            </div>
            <div className="topbar-meta">
              <span className={`mode-pill mode-pill-${trackedFlightsState.mode}`}>{trackedFlightsState.mode}</span>
              <span className="muted-copy">Public-signal MVP only</span>
            </div>
          </header>
          <main className="page-body">
            <Routes>
              <Route
                path="/"
                element={
                  <HomePage
                    trackedFlights={trackedFlights}
                    createTrackedFlight={createTrackedFlight}
                    refreshTrackedFlight={refreshTrackedFlight}
                    archiveTrackedFlight={archiveTrackedFlight}
                    mode={trackedFlightsState.mode}
                    error={trackedFlightsState.error}
                    loading={trackedFlightsState.loading}
                  />
                }
              />
              <Route
                path="/tracked"
                element={
                  <TrackedPage
                    trackedFlightsState={trackedFlightsState}
                    createTrackedFlight={createTrackedFlight}
                    refreshTrackedFlight={refreshTrackedFlight}
                    archiveTrackedFlight={archiveTrackedFlight}
                  />
                }
              />
              <Route
                path="/flight/:id"
                element={
                  <FlightDetailPage
                    trackedFlights={trackedFlights}
                    refreshTrackedFlight={refreshTrackedFlight}
                    archiveTrackedFlight={archiveTrackedFlight}
                    loading={trackedFlightsState.loading}
                  />
                }
              />
              <Route path="/methodology" element={<MethodologyPage />} />
              <Route path="/settings" element={<SettingsPage mode={trackedFlightsState.mode} error={trackedFlightsState.error} />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
