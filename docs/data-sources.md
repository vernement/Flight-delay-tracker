# Data Sources

This MVP is built around public or locally controlled data only.

Allowed source families in the current implementation:

- Local JSON fixtures for flights, weather context, and ATFM context.
- Publicly shareable schedule, rotation, or airport context sources when added later behind Cloud Functions.
- Public ADS-B style context when available and lawfully reusable.

Current restrictions:

- No protected professional source that requires a login is queried.
- No NM or NOP protected portal is scraped.
- No private operational source is copied into the repository.
- No external source is allowed to break the analysis flow if it becomes unavailable.

If a public source is missing, the providers return `available: false`, `confidence: 0`, and `warnings: ["source_unavailable"]`.
