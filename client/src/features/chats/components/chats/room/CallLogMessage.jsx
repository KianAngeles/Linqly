import acceptCallIcon from "../../../../../assets/icons/chat-panel-icons/accept-call.png";
import missCallIcon from "../../../../../assets/icons/chat-panel-icons/miss-call.png";

function formatDuration(durationSec) {
  const total = Math.max(0, Number(durationSec) || 0);
  if (total < 60) return `${total} secs`;
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function formatTime(createdAt) {
  if (!createdAt) return "";
  const dt = new Date(createdAt);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export default function CallLogMessage({
  status,
  durationSec,
  createdAt,
  onCallBack,
}) {
  const isMissed = status === "missed";
  const title = isMissed ? "Missed audio call" : "Audio call";
  const subtitle = isMissed ? formatTime(createdAt) : formatDuration(durationSec);
  const icon = isMissed ? missCallIcon : acceptCallIcon;

  return (
    <div className="card mw-100 p-2">
      <div className="d-flex align-items-center gap-2 mb-2">
        <div className={isMissed ? "rounded-circle p-1 border border-danger bg-danger-subtle" : "rounded-circle p-1 border bg-body-secondary"}>
          <img src={icon} width="18" height="18" className="d-block object-fit-contain" alt="" />
        </div>
        <div>
          <div className="fw-semibold text-break">{title}</div>
          <div className="small text-body-secondary">{subtitle}</div>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-wrap w-100"
        onClick={onCallBack}
        disabled={!onCallBack}
      >
        Call back
      </button>
    </div>
  );
}
