import { useRef, useState } from "react";

const actionClass = "btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm px-2";

export default function ChatHeader({
  headingRef,
  username,
  title = "Chat",
  avatarUrl,
  avatarFallbackText = "",
  isOnline,
  isMuted,
  showBackButton = false,
  onBack,
  showCallButton = false,
  disableCallButton = false,
  onCall,
  showSettingsToggle = false,
  isSettingsVisible = true,
  onToggleSettings,
  groupCallBanner = null,
}) {
  const [failedAvatar, setFailedAvatar] = useState("");
  const lastCallRef = useRef(0);
  const avatarInitial = String(avatarFallbackText || title || username || "?")
    .trim()
    .charAt(0)
    .toUpperCase() || "?";
  const settingsLabel = isSettingsVisible ? "Hide chat settings" : "Show chat settings";

  function handleCall() {
    const now = Date.now();
    if (now - lastCallRef.current < 500) return;
    lastCallRef.current = now;
    onCall?.();
  }

  return (
    <header className="position-relative z-2 flex-shrink-0">
      <div className="d-flex align-items-center gap-2 border-bottom pb-2 mb-2">
        {showBackButton && (
          <button type="button" className={actionClass} onClick={onBack} aria-label="Back to chats" title="Back to chats">
            <span aria-hidden="true">←</span>
          </button>
        )}
        {avatarUrl && avatarUrl !== failedAvatar ? (
          <img
            src={avatarUrl}
            alt=""
            width={36}
            height={36}
            className="rounded-circle object-fit-cover flex-shrink-0"
            onError={() => setFailedAvatar(avatarUrl)}
          />
        ) : (
          <svg width="36" height="36" className="rounded-circle bg-body-secondary flex-shrink-0" aria-hidden="true">
            <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor" className="fw-semibold">
              {avatarInitial}
            </text>
          </svg>
        )}
        <div className="flex-grow-1 overflow-hidden">
          <h2 className="h6 mb-0 text-truncate" title={title} tabIndex={-1} ref={headingRef}>{title}</h2>
          {(isOnline || isMuted) && (
            <div className="d-flex flex-wrap gap-2 small text-body-secondary">
              {isOnline && <span>Online</span>}
              {isMuted && <span>Muted</span>}
            </div>
          )}
        </div>
        <div className="d-flex align-items-center gap-1 flex-shrink-0">
          <span className="small text-body-secondary d-none d-xl-inline me-1">You: {username}</span>
          {showCallButton && (
            <button
              type="button"
              className={actionClass}
              onClick={handleCall}
              disabled={disableCallButton}
              aria-label="Start call"
              title="Start call"
            >
              <span aria-hidden="true">☎︎</span>
            </button>
          )}
          {showSettingsToggle && (
            <button
              type="button"
              className={actionClass}
              onClick={onToggleSettings}
              aria-label={settingsLabel}
              aria-expanded={isSettingsVisible}
              title={settingsLabel}
            >
              <span aria-hidden="true">…</span>
            </button>
          )}
        </div>
      </div>
      {groupCallBanner}
    </header>
  );
}
