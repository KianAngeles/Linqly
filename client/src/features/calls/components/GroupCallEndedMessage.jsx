import callEndedIcon from "../../../assets/icons/chat-panel-icons/accept-call.png";

function formatDuration(durationSec) {
  const total = Math.max(0, Number(durationSec) || 0);
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, "0");
  return `${mins}m ${secs}s`;
}

function formatTime(value) {
  if (!value) return "";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function GroupCallEndedMessage({
  endedByName,
  endedAt,
  durationSec = 0,
}) {
  return (
    <div className="card mw-100 p-2 text-break">
      <div className="d-flex align-items-start gap-2">
        <img src={callEndedIcon} alt="" width="32" height="32" className="bg-white rounded-circle p-1 flex-shrink-0" />
        <div className="overflow-hidden small text-body-secondary">
          <div className="fw-semibold text-body">Call ended</div>
          <div>Ended by {endedByName || "Unknown"}</div>
          <div>{formatTime(endedAt)}</div>
          {durationSec > 0 && <div>{formatDuration(durationSec)}</div>}
        </div>
      </div>
    </div>
  );
}
