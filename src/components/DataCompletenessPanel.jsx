export function DataCompletenessPanel({ rows, warnings }) {
  return (
    <section className="surface-card completeness-card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Data completeness</p>
          <h2>Every verdict carries explicit limits.</h2>
        </div>
      </div>
      <div className="completeness-list">
        {rows.map((row) => (
          <div key={row.key} className="completeness-row">
            <span>{row.label}</span>
            <strong className={row.available ? 'available-flag' : 'missing-flag'}>
              {row.available ? 'Available' : 'Missing'}
            </strong>
          </div>
        ))}
      </div>
      {warnings.length ? (
        <div className="warning-strip">
          <span>Warnings</span>
          <p>{warnings.join(', ')}</p>
        </div>
      ) : null}
    </section>
  );
}
