export function RotationChainTimeline({ chainRows }) {
  return (
    <section className="surface-card timeline-card">
      <div className="card-heading">
        <div>
          <p className="eyebrow">Rotation chain</p>
          <h2>Inherited delay sits above the verdict.</h2>
        </div>
      </div>
      <div className="timeline-list">
        {chainRows.map((row, index) => (
          <article key={`${row.flightNumber}-${index}`} className="timeline-row">
            <div className="timeline-marker">
              <span>{index + 1}</span>
            </div>
            <div className="timeline-copy">
              <div className="timeline-headline">
                <strong>{row.flightNumber}</strong>
                <span>
                  {row.origin} {'->'} {row.destination}
                </span>
              </div>
              <p>{row.inheritedDelayLabel}</p>
              <p>{row.primaryDelayLabel}</p>
              <p>{row.causeLabel}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
