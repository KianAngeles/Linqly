export default function GroupCallHeaderBanner({
  startedByName,
  participantCount = 0,
  onJoin,
  canJoin = true,
}) {
  return (
    <div className="d-flex align-items-center gap-2 bg-body-tertiary border rounded-3 p-2 mb-2">
      <div className="flex-grow-1 overflow-hidden small" role="status">
        <div className="fw-semibold">Ongoing call ? {participantCount || 0} in call</div>
        <div className="text-truncate text-body-secondary" title={startedByName}>
          Started by {startedByName || "Unknown"}
        </div>
      </div>
      <button
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary rounded-pill flex-shrink-0"
        onClick={onJoin}
        disabled={!canJoin || !onJoin}
      >
        Join
      </button>
    </div>
  );
}
