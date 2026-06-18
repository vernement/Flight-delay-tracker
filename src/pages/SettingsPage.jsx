export function SettingsPage({ mode, error }) {
  return (
    <div className="page-grid">
      <section className="page-column page-column-main">
        <div className="surface-card prose-card">
          <p className="eyebrow">Settings</p>
          <h1>Execution mode and next steps</h1>
          <p>
            This MVP defaults to demo mode until Firebase client configuration is provided. When Firebase is
            configured, the app signs in anonymously, subscribes to tracked flights, and calls secure
            `europe-west1` callables.
          </p>
          <h2>Current mode</h2>
          <p>{mode}</p>
          {error ? <p className="form-error">{error}</p> : null}
        </div>
      </section>
      <section className="page-column">
        <div className="surface-card info-card">
          <h2>Planned next steps</h2>
          <ul className="plain-list">
            <li>Real provider integrations behind the current service interfaces.</li>
            <li>User notifications once delay likelihood crosses a threshold.</li>
            <li>Dedicated methodology route backed by live evidence metadata.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
