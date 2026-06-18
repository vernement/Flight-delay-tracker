import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';

import { CauseScoresPanel } from '../components/CauseScoresPanel.jsx';
import { DataCompletenessPanel } from '../components/DataCompletenessPanel.jsx';
import { FlightRiskSummaryCard } from '../components/FlightRiskSummaryCard.jsx';
import { RotationChainTimeline } from '../components/RotationChainTimeline.jsx';
import { useFlightAnalysisVm } from '../hooks/useFlightAnalysisVm.js';

export function FlightDetailPage({ trackedFlights, refreshTrackedFlight, archiveTrackedFlight, loading }) {
  const { id } = useParams();
  const trackedFlight = trackedFlights.find((flight) => flight.id === id) ?? null;
  const analysis = trackedFlight?.analysis ?? null;
  const vm = useFlightAnalysisVm(analysis, trackedFlight);

  useEffect(() => {
    if (trackedFlight && !analysis) {
      void refreshTrackedFlight(trackedFlight.id);
    }
  }, [analysis, refreshTrackedFlight, trackedFlight]);

  if (!trackedFlight) {
    return (
      <section className="surface-card empty-state-card">
        <h2>Tracked flight not found</h2>
        <p>The requested tracked flight is missing from the current session.</p>
        <Link className="primary-button inline-button" to="/tracked">
          Back to tracked flights
        </Link>
      </section>
    );
  }

  return (
    <div className="detail-layout">
      <section className="detail-main">
        <FlightRiskSummaryCard vm={vm} />
        <RotationChainTimeline chainRows={vm.chainRows} />
      </section>
      <section className="detail-side">
        <div className="detail-actions">
          <button type="button" className="primary-button" onClick={() => refreshTrackedFlight(trackedFlight.id)} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh analysis'}
          </button>
          <button type="button" className="secondary-button" onClick={() => archiveTrackedFlight(trackedFlight.id)}>
            Archive flight
          </button>
        </div>
        <CauseScoresPanel rows={vm.causeScoreRows} />
        <DataCompletenessPanel rows={vm.dataCompletenessRows} warnings={vm.warnings} />
        <section className="surface-card debug-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">Debug payload</p>
              <h2>Traceability first</h2>
            </div>
          </div>
          <pre>{vm.debugJson}</pre>
        </section>
      </section>
    </div>
  );
}
