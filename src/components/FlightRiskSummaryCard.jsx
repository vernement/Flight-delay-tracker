import { EvidenceLevelBadge } from './EvidenceLevelBadge.jsx';

export function FlightRiskSummaryCard({ vm }) {
  return (
    <section className="surface-card summary-card">
      <div className="summary-headline">
        <div>
          <p className="eyebrow">Tracked flight</p>
          <h2>{vm.headline}</h2>
        </div>
        <EvidenceLevelBadge value={vm.evidenceLabel.replace('Niveau de preuve ', '')} />
      </div>
      <div className="summary-grid">
        <div className="summary-metric">
          <span>Delay risk</span>
          <strong>{vm.delayRiskLabel}</strong>
        </div>
        <div className="summary-metric">
          <span>Likely range</span>
          <strong>{vm.delayRangeLabel}</strong>
        </div>
        <div className="summary-metric summary-metric-wide">
          <span>Immediate cause</span>
          <strong>{vm.immediateCauseLabel}</strong>
        </div>
        <div className="summary-metric summary-metric-wide">
          <span>Root cause</span>
          <strong>{vm.rootCauseLabel}</strong>
        </div>
      </div>
    </section>
  );
}
