import { useEffect, useRef } from "react";
import bootstrap from "bootstrap/dist/js/bootstrap.bundle.min.js";

export default function ParticipantMoreMenu({
  name,
  isMutedForMe,
  isVideoHiddenForMe,
  onToggleMuteForMe,
  onToggleHideVideoForMe,
  onViewProfile,
  showAdminActions,
  canForceMute,
  canRemoveFromCall,
  onForceMute,
  onRemoveFromCall,
}) {
  const toggle = useRef(null);

  useEffect(() => {
    const dropdown = bootstrap.Dropdown.getOrCreateInstance(toggle.current, {
      popperConfig: {
        strategy: "fixed",
        modifiers: [{ name: "preventOverflow", options: { altAxis: true, tether: false, padding: 8 } }],
      },
    });
    return () => dropdown.dispose();
  }, []);

  function select(event) {
    if (!event.target.closest("button")) return;
    bootstrap.Dropdown.getInstance(toggle.current)?.hide();
    toggle.current.focus({ preventScroll: true });
  }

  return (
    <div className="dropdown ms-auto">
      <button
        ref={toggle}
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary px-2"
        data-bs-toggle="dropdown"
        aria-expanded="false"
        aria-label={`More options for ${name}`}
      >
        <span aria-hidden="true">?</span>
      </button>
      <div className="dropdown-menu dropdown-menu-end shadow-sm" role="menu" onClickCapture={select}>
        <button type="button" className="dropdown-item" role="menuitem" onClick={onToggleMuteForMe}>
          {isMutedForMe ? "Unmute for me" : "Mute for me"}
        </button>
        <button type="button" className="dropdown-item" role="menuitem" onClick={onToggleHideVideoForMe}>
          {isVideoHiddenForMe ? "Show video" : "Hide video for me"}
        </button>
        <hr className="dropdown-divider" />
        <button type="button" className="dropdown-item" role="menuitem" onClick={onViewProfile}>
          View profile
        </button>
        {showAdminActions && (
          <>
            <hr className="dropdown-divider" />
            <button type="button" className="dropdown-item" role="menuitem" disabled={!canForceMute} onClick={onForceMute}>
              Mute participant
            </button>
            <button type="button" className="dropdown-item text-danger" role="menuitem" disabled={!canRemoveFromCall} onClick={onRemoveFromCall}>
              Remove from call
            </button>
          </>
        )}
      </div>
    </div>
  );
}
