import { Link } from 'react-router-dom';

export function TrackedFlightsList({
  trackedFlights,
  currentFlightId = null,
  onRefresh,
  onArchive,
  compact = false,
}) {
  if (!trackedFlights.length) {
    return <p className="empty-copy">No tracked flight yet.</p>;
  }

  return (
    <div className={`tracked-list ${compact ? 'tracked-list-compact' : ''}`}>
      {trackedFlights.map((trackedFlight) => (
        <article
          key={trackedFlight.id}
          className={`tracked-item ${currentFlightId === trackedFlight.id ? 'tracked-item-active' : ''}`}
        >
          <div className="tracked-item-copy">
            <div className="tracked-item-topline">
              <strong>{trackedFlight.flightNumber}</strong>
              <span>{trackedFlight.date}</span>
            </div>
            <p>
              {trackedFlight.origin} {'->'} {trackedFlight.destination}
            </p>
            <span className={`status-pill status-${trackedFlight.status}`}>{trackedFlight.status}</span>
          </div>
          <div className="tracked-item-actions">
            <Link className="text-button" to={`/flight/${trackedFlight.id}`}>
              Open
            </Link>
            <button type="button" className="text-button" onClick={() => onRefresh(trackedFlight.id)}>
              Refresh
            </button>
            <button type="button" className="text-button" onClick={() => onArchive(trackedFlight.id)}>
              Archive
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
