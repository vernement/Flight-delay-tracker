export function EvidenceLevelBadge({ value }) {
  return <span className={`evidence-badge evidence-${String(value || 'E').slice(-1)}`}>{value}</span>;
}
