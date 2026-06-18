export function CauseScoresPanel({ rows }) {
  return (
    <section className="surface-card score-card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Deterministic scoring</p>
          <h2>Signals stay visible, even when confidence stays low.</h2>
        </div>
      </div>
      <div className="score-list">
        {rows.map((row) => (
          <div key={row.key} className="score-row">
            <div className="score-row-header">
              <span>{row.label}</span>
              <strong>{row.percentLabel}</strong>
            </div>
            <div className="score-track">
              <span className="score-fill" style={{ width: `${Math.round(row.value * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
