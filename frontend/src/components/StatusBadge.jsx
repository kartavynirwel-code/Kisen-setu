const LABELS = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected', COMMITTED: 'Saved', VALIDATED: 'Checked only' };

export function StatusBadge({ status }) {
  return <span className={`badge badge-${String(status).toLowerCase()}`}>{LABELS[status] || status}</span>;
}
