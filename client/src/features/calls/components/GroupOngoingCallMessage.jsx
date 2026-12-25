import ongoingCallIcon from "../../../assets/icons/chat-panel-icons/ongoing-call.png";

function formatTime(createdAt) {
  if (!createdAt) return "";
  const dt = new Date(createdAt);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatParticipantSummary(participantNames, participantCount) {
  const names = Array.isArray(participantNames)
    ? participantNames.filter(Boolean)
    : [];
  if (names.length === 0) return `${participantCount || 0} in call`;
  const firstTwo = names.slice(0, 2);
  const remaining = Math.max(0, (participantCount || names.length) - firstTwo.length);
  return remaining > 0
    ? `${firstTwo.join(", ")} +${remaining}`
    : `${firstTwo.join(", ")}`;
}

export default function GroupOngoingCallMessage({
  startedByName,
  participantCount = 0,
  participantNames = [],
  createdAt,
  onJoin,
  canJoin = true,
  isRinging = false,
}) {
  const summary = formatParticipantSummary(participantNames, participantCount);
  const count = `${participantCount || 0} in call`;

  return (
    <div className="card mw-100 p-2 gap-2 text-break">
      <div className="d-flex align-items-start gap-2">
        <img src={ongoingCallIcon} alt="" width="32" height="32" className="bg-white rounded-circle p-1 flex-shrink-0" />
        <div className="overflow-hidden small text-body-secondary">
          <div className="fw-semibold text-body">Ongoing Call</div>
          <div>started by {startedByName || "Unknown"}</div>
          <div>{count}</div>
          {summary !== count && <div>{summary}</div>}
          {isRinging && <div className="fw-semibold text-body">Ringing...</div>}
          {!!createdAt && <div>{formatTime(createdAt)}</div>}
        </div>
      </div>
      <button
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary w-100"
        onClick={onJoin}
        disabled={!canJoin || !onJoin}
      >
        Join
      </button>
    </div>
  );
}
