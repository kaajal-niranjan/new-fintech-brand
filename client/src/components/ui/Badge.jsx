const STATUS_LABELS = {
  active: "Active",
  suspended: "Suspended",
  completed: "Completed",
  pending: "Pending",
  rejected: "Declined"
};

const statusLabel = (status) => STATUS_LABELS[status] || status;

export function StatusBadge({ status }) {
  return <span className={`badge ${status}`}>{statusLabel(status)}</span>;
}

export default function Badge({ tone, className = "", children }) {
  const classes = ["badge", tone || "", className].filter(Boolean).join(" ");
  return <span className={classes}>{children}</span>;
}
