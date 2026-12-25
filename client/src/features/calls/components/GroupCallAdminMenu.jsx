import { useState } from "react";

export default function GroupCallAdminMenu({
  isVisible,
  canMuteAll = false,
  busy = false,
  onMuteAll,
  participants = [],
  onAskUnmute,
}) {
  const [targetUserId, setTargetUserId] = useState("");
  const muted = participants.filter((participant) => participant.isMuted === true);
  const target = muted.find((participant) => String(participant.userId) === targetUserId);

  // An unmuted or departed participant must be selected again if they return.
  if (targetUserId && !target) setTargetUserId("");
  if (!isVisible) return null;

  function askUnmute() {
    if (!target || busy || !onAskUnmute) return;
    onAskUnmute(targetUserId);
    setTargetUserId("");
  }

  return (
    <div className="d-flex align-items-center gap-1 flex-grow-1 mw-100" role="group" aria-label="Group call administration">
      <button
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary px-2"
        onClick={onMuteAll}
        disabled={busy || !canMuteAll || !onMuteAll}
      >
        Mute all
      </button>
      <select
        className="form-select form-select-sm col text-truncate"
        aria-label="Muted participant"
        value={target ? targetUserId : ""}
        onChange={(event) => setTargetUserId(event.target.value)}
        disabled={busy || muted.length === 0}
      >
        <option value="">{muted.length ? "Select user" : "No muted users"}</option>
        {muted.map((participant) => (
          <option key={participant.userId} value={participant.userId}>
            {participant.displayName || participant.name || "User"}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary px-2"
        onClick={askUnmute}
        disabled={busy || !target || !onAskUnmute}
      >
        Ask unmute
      </button>
    </div>
  );
}
