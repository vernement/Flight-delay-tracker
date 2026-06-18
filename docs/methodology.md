# Methodology

Flight Delay Chain Tracker estimates delay risk by combining aircraft rotation propagation with optional public context.

The MVP is intentionally cautious:

- It can say that an ATC explanation is compatible, partially compatible, or weakly compatible with the public signals.
- It can say that a previous rotation appears to explain a large share of the expected delay.
- It can say that the data is insufficient or conflicting.

The MVP does not claim official certainty from public signals alone.
It does not say that a pilot lies.
It does not say that an airline lies.
It does not say that air traffic control is responsible.

Primary components in the MVP:

1. Flight identity normalization.
2. Turnaround availability estimation.
3. Inherited delay versus primary delay separation.
4. Deterministic cause scoring.
5. Explicit evidence levels from A through E.

When weather or ATFM context is missing, the analysis still runs and the evidence level degrades instead of inventing confidence.
