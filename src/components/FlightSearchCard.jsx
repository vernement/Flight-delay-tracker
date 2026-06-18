import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function FlightSearchCard({ onSubmit, disabled = false }) {
  const navigate = useNavigate();
  const [formState, setFormState] = useState({
    flightNumber: 'AF1535',
    date: '2026-06-16',
    origin: 'CDG',
    destination: 'BER',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submissionLockRef = useRef(false);

  async function submitFlightSearch() {
    if (submissionLockRef.current || disabled) {
      return;
    }

    submissionLockRef.current = true;
    setSubmitting(true);
    setError('');

    try {
      const response = await onSubmit(formState);
      navigate(`/flight/${response.trackedFlightId}`);
    } catch (submitError) {
      setError(submitError.message || 'Unable to create tracked flight.');
    } finally {
      submissionLockRef.current = false;
      setSubmitting(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    void submitFlightSearch();
  }

  function handleButtonClick(event) {
    event.preventDefault();
    void submitFlightSearch();
  }

  function handleFormKeyDown(event) {
    if (event.key !== 'Enter' || event.defaultPrevented) {
      return;
    }

    const tagName = String(event.target?.tagName ?? '').toLowerCase();
    if (tagName === 'textarea' || disabled || submitting) {
      return;
    }

    event.preventDefault();
    void submitFlightSearch();
  }

  return (
    <form className="surface-card search-card" onSubmit={handleSubmit} onKeyDown={handleFormKeyDown}>
      <div className="card-heading">
        <div>
          <p className="eyebrow">Track a flight</p>
          <h2>Estimate inherited delay before the aircraft arrives.</h2>
        </div>
        <span className="grid-pill">MVP</span>
      </div>
      <div className="field-grid">
        <label>
          <span>Flight number</span>
          <input
            value={formState.flightNumber}
            onChange={(event) => setFormState((current) => ({ ...current, flightNumber: event.target.value }))}
            placeholder="AF1535"
          />
        </label>
        <label>
          <span>Date</span>
          <input
            type="date"
            value={formState.date}
            onChange={(event) => setFormState((current) => ({ ...current, date: event.target.value }))}
          />
        </label>
        <label>
          <span>Origin</span>
          <input
            value={formState.origin}
            onChange={(event) => setFormState((current) => ({ ...current, origin: event.target.value.toUpperCase() }))}
            placeholder="CDG"
          />
        </label>
        <label>
          <span>Destination</span>
          <input
            value={formState.destination}
            onChange={(event) => setFormState((current) => ({ ...current, destination: event.target.value.toUpperCase() }))}
            placeholder="BER"
          />
        </label>
      </div>
      <div className="card-actions">
        <button
          type="button"
          className="primary-button"
          disabled={disabled || submitting}
          onClick={handleButtonClick}
        >
          {submitting ? 'Analyzing...' : disabled ? 'Initializing session...' : 'Create tracked flight'}
        </button>
        <p className="card-note">No protected professional source is queried in MVP mode.</p>
      </div>
      {error ? <p className="form-error">{error}</p> : null}
    </form>
  );
}
