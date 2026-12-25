import LocationSwitch from "./LocationSwitch";
import { useId } from "react";
import RadiusControls from "./RadiusControls";

export default function ControlsPanel({
  radiusMeters,
  onChangeRadius,
  shareAllEnabled,
  onToggleShareAll,
  shareAllLoading,
  shareAllNote,
  onShareAllNoteChange,
  shareAllError,
  showMyHangouts,
  onToggleMyHangouts,
  showJoinedList,
  onToggleJoinedList,
  joinedHangoutsCount,
  myHangoutsCount,
  showIcon,
  hiddenIcon,
  joinedListContent,
  footer = null,
}) {
  const noteId = useId();
  return (
    <div className="text-body d-flex flex-column gap-2">
      <RadiusControls radiusMeters={radiusMeters} onChangeRadius={onChangeRadius} />

      <div className="bg-body text-break p-3 rounded-3 shadow-sm">
        <div className="fw-semibold small">Friends only</div>
        <LocationSwitch checked={shareAllEnabled} onChange={onToggleShareAll} disabled={shareAllLoading}>
          Share with friends
        </LocationSwitch>
        <div className="text-body-secondary small">Friends can see you on the map</div>
        <div className="mt-1">
          <label className="form-label small mb-1" htmlFor={noteId}>
            Note
          </label>
          <input
            id={noteId}
            className="form-control form-control-sm"
            maxLength={16}
            placeholder="On the way"
            value={shareAllNote}
            onChange={onShareAllNoteChange}
          />
        </div>
        {shareAllLoading && (
          <div className="text-body-secondary small d-flex align-items-center gap-2">
            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
            Updating location...
          </div>
        )}
        {shareAllError && <div role="alert" className="text-danger small">{shareAllError}</div>}
      </div>

      <div className="bg-body rounded-3 shadow-sm">
        <div className="d-flex flex-wrap align-items-center gap-1 p-2 ps-3">
          <div className="flex-grow-1">
            <div className="fw-semibold small">
              {showMyHangouts ? "Created hangouts" : "Joined hangouts"}
            </div>
            <div className="d-flex align-items-center gap-2 text-body-secondary small">
              <span>{showMyHangouts ? myHangoutsCount : joinedHangoutsCount} in this area</span>
              <button
                type="button"
                className="btn btn-sm btn-light"
                aria-expanded={showJoinedList}
                onClick={onToggleJoinedList}
                aria-label={showJoinedList ? "Hide list" : "Show list"}
                title={showJoinedList ? "Hide" : "Show"}
              >
                <img width="18" height="18" src={showJoinedList ? hiddenIcon : showIcon} alt="" />
              </button>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary"
            onClick={onToggleMyHangouts}
          >
            {showMyHangouts ? "Joined" : "Created"}
          </button>
        </div>
        {showJoinedList && joinedListContent}
      </div>

      {footer}
    </div>
  );
}
