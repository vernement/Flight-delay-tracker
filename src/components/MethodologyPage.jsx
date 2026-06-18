import { EvidenceLevelBadge } from './EvidenceLevelBadge.jsx';

const evidenceRows = [
  ['A', 'Confirmed flight-level source such as authorized regulation or delay reason data.'],
  ['B', 'Strong public context aligned with route, timing, and airport conditions.'],
  ['C', 'Plausible aggregated public context without flight-level certainty.'],
  ['D', 'Weak indirect signals such as ADS-B or rotation only.'],
  ['E', 'Insufficient or conflicting data.'],
];

export function MethodologyPage() {
  return (
    <div className="page-grid">
      <section className="page-column page-column-main">
        <div className="section-intro">
          <p className="eyebrow">Methodology</p>
          <h1>Delay prediction stays probabilistic, traceable, and restrained.</h1>
          <p>
            This MVP attributes delay using aircraft rotation propagation plus optional public context for ATFM,
            weather, and airport congestion. It never claims official certainty from public signals alone.
          </p>
        </div>
        <div className="surface-card prose-card">
          <h2>Safe language policy</h2>
          <p>
            The UI can say an ATC explanation is compatible, partially compatible, or weakly compatible with the
            available signals. It does not accuse pilots, airlines, or controllers of lying.
          </p>
          <h2>Public data only</h2>
          <p>
            The MVP is designed to keep working even when weather or ATFM context is missing. In that case, it
            degrades the evidence level instead of inventing certainty.
          </p>
        </div>
      </section>
      <section className="page-column">
        <section className="surface-card methodology-card">
          <h2>Evidence levels</h2>
          <div className="evidence-list">
            {evidenceRows.map(([level, description]) => (
              <div key={level} className="evidence-row">
                <EvidenceLevelBadge value={level} />
                <p>{description}</p>
              </div>
            ))}
          </div>
        </section>
      </section>
    </div>
  );
}
