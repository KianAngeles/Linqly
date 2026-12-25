import LocationSwitch from "./LocationSwitch";
import { useId, useRef, useState } from "react";
import { useDarkMode } from "../../../shared/ui/theme";
import NotificationAvatar from "../../notifications/components/NotificationAvatar";
import moreIcon from "../../../assets/icons/more.png";

const statusOptions = ["Confirmed", "On the way", "Running late", "Arrived", "Waiting"];

function Person({ name, handle, src, onOpenProfile }) {
  return (
    <button
      type="button"
      className="focus-ring focus-ring-secondary btn text-body text-start text-wrap justify-content-start d-flex align-items-center gap-2 p-1 w-100 overflow-hidden"
      disabled={!handle}
      onClick={() => onOpenProfile?.(handle, { newTab: true })}
    >
      <NotificationAvatar name={name} src={src} />
      <span className="text-break overflow-hidden fw-semibold small">{name}</span>
    </button>
  );
}

function AttendeeActions({ name, onRemove }) {
  const trigger = useRef(null);

  return (
    <div className="dropdown">
      <button
        ref={trigger}
        type="button"
        className="btn btn-sm btn-light"
        aria-label={"More actions for " + name}
        data-bs-toggle="dropdown"
        aria-expanded="false"
      >
        <img src={moreIcon} width="18" height="18" alt="" />
      </button>
      <div className="dropdown-menu">
        <button
          type="button"
          className="dropdown-item"
          onClick={() => {
            trigger.current.focus();
            onRemove();
          }}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

export default function HangoutDetailCard({
  selected,
  currentUserId,
  userLocation,
  isCreator,
  isJoined,
  isFull,
  isDetailLoading,
  shareEnabled,
  shareError,
  shareLoading,
  shareNote,
  shareNoteError,
  driveDistanceLoading,
  driveDistanceKm,
  driveDistanceError,
  routeLoading,
  routeVisible,
  routeError,
  formatDateTime,
  resolveAvatar,
  distanceKm,
  onClose,
  onJoinLeave,
  joinActionError,
  isJoinApprovalRequired,
  isJoinRequestPending,
  pendingJoinRequests,
  joinRequestActionKey,
  onApproveJoinRequest,
  onDeclineJoinRequest,
  onOpenProfile,
  onRequestRemoveAttendee,
  onDelete,
  onEdit,
  onToggleShareLocation,
  onToggleRoute,
  onShareNoteChange,
  onUpdateAttendeeStatus,
  attendeeStatusUpdatingId,
  attendeeStatusError,
}) {
  const [showShared, setShowShared] = useState(false);
  const [joining, setJoining] = useState(false);
  const noteId = useId();
  const primary = useDarkMode() ? "btn btn-light" : "btn btn-dark";
  if (!selected) return null;

  async function joinLeave() {
    if (joining) return;
    setJoining(true);
    try {
      await onJoinLeave();
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="card bg-body text-body border-0 shadow-sm w-100 flex-shrink-0 text-break mb-5 mb-md-0 pb-5 pb-md-0">
      <div className="card-header d-flex align-items-start justify-content-between gap-2 p-3">
        <div>
          <h2 className="fs-5 mb-1">{selected.title}</h2>
          <div className="text-body-secondary small">
            Hosted by {selected.creator?.username || "Unknown"}
          </div>
        </div>
        <button type="button" className="btn-close flex-shrink-0" aria-label="Close hangout details" onClick={onClose} />
      </div>

      <div className="card-body text-body">
        <div className="d-flex flex-column gap-2 small">
          <div className="row g-2">
            <div className="col-6">
              <div className="fw-semibold">Starts</div>
              <div>{formatDateTime(selected.startsAt)?.split(",")[0]}</div>
              <div className="text-body-secondary small">
                {formatDateTime(selected.startsAt)?.split(",")[1]?.trim() || ""}
              </div>
            </div>
            <div className="col-6">
              <div className="fw-semibold">Ends</div>
              <div>{formatDateTime(selected.endsAt)?.split(",")[0]}</div>
              <div className="text-body-secondary small">
                {formatDateTime(selected.endsAt)?.split(",")[1]?.trim() || ""}
              </div>
            </div>
          </div>
          <div className="row g-2">
            <div className="col-6">
              <div className="fw-semibold">Visibility</div>
              <div>{selected.visibility || "friends"}</div>
            </div>
            {selected?.location?.coordinates?.length === 2 && userLocation && (
              <div className="col-6">
                <div className="fw-semibold">Distance</div>
                <div>
                  {driveDistanceLoading
                    ? "Calculating..."
                    : driveDistanceKm !== null
                      ? `${driveDistanceKm.toFixed(2)} km`
                      : `${distanceKm(userLocation, {
                          lng: selected.location.coordinates[0],
                          lat: selected.location.coordinates[1],
                        })?.toFixed(2)} km`}
                </div>
                {driveDistanceError && (
                  <div className="text-body-secondary small">{driveDistanceError}</div>
                )}
              </div>
            )}
          </div>
        </div>

        {selected.description && (
          <div className="small mt-3">
            <div className="fw-semibold">Description</div>
            <div>{selected.description}</div>
          </div>
        )}

        <div className="mt-3">
          <div className="fw-semibold small">Attendees ({selected.attendeeCount ?? selected.attendees?.length ?? 0})</div>
          {selected.maxAttendees && (
            <div className="text-body-secondary small">Max attendees: {selected.maxAttendees}</div>
          )}
          <div className="list-group list-group-flush mt-2">
            {(selected.attendees || []).map((a) => {
              const src = resolveAvatar(a.avatarUrl);
              const isSelf = String(a.id || "") === String(currentUserId || "");
              const name = a.displayName || a.username || "Unknown";
              const currentStatus = a.status || a.attendanceStatus || "Confirmed";
              return (
                <div key={a.id} className="list-group-item px-0">
                  <Person
                    name={name}
                    handle={a.username || a.displayName}
                    src={src}
                    onOpenProfile={onOpenProfile}
                  />
                  {isSelf ? (
                    <select
                      aria-label="My attendance status"
                      className="form-select form-select-sm mt-1"
                      value={currentStatus}
                      onChange={(e) => onUpdateAttendeeStatus?.(a.id, e.target.value)}
                      disabled={String(attendeeStatusUpdatingId || "") === String(a.id || "")}
                    >
                      {statusOptions.map((opt) => <option key={opt}>{opt}</option>)}
                    </select>
                  ) : (
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      {isCreator && (
                        <AttendeeActions name={name} onRemove={() => onRequestRemoveAttendee?.(a)} />
                      )}
                      <span className="badge text-bg-secondary text-wrap">{currentStatus}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {attendeeStatusError && (
            <div role="alert" className="alert alert-secondary small mt-2">{attendeeStatusError}</div>
          )}
        </div>

        {isCreator && Array.isArray(pendingJoinRequests) && (
          <div className="mt-3">
            <div className="d-flex justify-content-between align-items-center">
              <div className="fw-semibold small">Join requests ({pendingJoinRequests.length})</div>
            </div>
            {pendingJoinRequests.length === 0 ? (
              <div className="text-body-secondary small mt-1">No pending requests.</div>
            ) : (
              <div className="d-grid gap-2 mt-2">
                {pendingJoinRequests.map((entry, idx) => {
                  const reqUser = entry?.user || null;
                  const reqId = String(reqUser?.id || "");
                  const reqUsername = String(reqUser?.username || "").replace(/^@+/, "").trim();
                  const reqDisplayName = String(
                    reqUser?.displayName || reqUser?.username || "Unknown"
                  ).trim();
                  const reqAvatar = resolveAvatar(reqUser?.avatarUrl);
                  const keyBase = reqId || `row-${idx}`;
                  const accepting = joinRequestActionKey === `accept:${reqId}`;
                  const declining = joinRequestActionKey === `decline:${reqId}`;
                  return (
                    <div key={keyBase} className="border-bottom pb-2">
                      <Person
                        name={reqDisplayName}
                        handle={reqUsername}
                        src={reqAvatar}
                        onOpenProfile={onOpenProfile}
                      />
                      <div className="small text-body-secondary">
                        {entry?.requestedAt ? new Date(entry.requestedAt).toLocaleString() : ""}
                      </div>
                      <div className="d-flex flex-wrap gap-2 mt-2">
                        <button
                          type="button"
                          className={primary + " btn-sm"}
                          disabled={!reqId || !!joinRequestActionKey}
                          onClick={() => onApproveJoinRequest?.(reqId)}
                        >
                          {accepting ? "Accepting..." : "Accept"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary"
                          disabled={!reqId || !!joinRequestActionKey}
                          onClick={() => onDeclineJoinRequest?.(reqId)}
                        >
                          {declining ? "Declining..." : "Decline"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isJoined && (
          <div className="mt-3">
            <LocationSwitch checked={shareEnabled} onChange={onToggleShareLocation} disabled={shareLoading}>
              Share my location with this hangout
            </LocationSwitch>
            {shareLoading && (
              <div className="text-body-secondary small mt-1 d-flex align-items-center gap-2">
                <span
                  className="spinner-border spinner-border-sm"
                  role="status"
                  aria-hidden="true"
                />
                Updating location...
              </div>
            )}
            {shareError && <div role="alert" className="text-danger small mt-1">{shareError}</div>}
            {shareEnabled && (
              <div className="mt-2">
                <label htmlFor={noteId} className="form-label small mb-1">Status note</label>
                <input
                  className="form-control form-control-sm"
                  id={noteId}
                  maxLength={20}
                  placeholder="On the way"
                  value={shareNote}
                  onChange={onShareNoteChange}
                />
                {shareNoteError && (
                  <div role="alert" className="text-danger small mt-1">{shareNoteError}</div>
                )}
              </div>
            )}
          </div>
        )}

        {selected?.location?.coordinates?.length === 2 && userLocation && (
          <div className="mt-3">
            <button
              type="button"
              className={primary + " btn-sm"}
              aria-pressed={routeVisible}
              onClick={onToggleRoute}
              disabled={routeLoading}
            >
              {routeLoading
                ? "Loading route..."
                : routeVisible
                  ? "Hide route"
                  : "Show route"}
            </button>
            {routeError && <div className="text-body-secondary small mt-1">{routeError}</div>}
          </div>
        )}

        {isJoined && selected.sharedLocations?.length > 0 && (
          <div className="mt-3">
            <div className="d-flex justify-content-between align-items-center mb-1">
              <div className="text-body-secondary small">Shared locations</div>
              <button
                type="button"
                className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary"
                aria-expanded={showShared}
                onClick={() => setShowShared((v) => !v)}
              >
                {showShared ? "Hide" : "Show"}
              </button>
            </div>
            {showShared && (
              <div className="d-grid gap-1">
                {selected.sharedLocations
                  .filter((entry) => entry.user?.id)
                  .map((entry, idx) => {
                    const coords = entry.location?.coordinates;
                    const loc =
                      coords && coords.length === 2
                        ? { lng: coords[0], lat: coords[1] }
                        : null;
                    const hangoutCoords = selected.location?.coordinates;
                    const hangoutLoc =
                      hangoutCoords && hangoutCoords.length === 2
                        ? { lng: hangoutCoords[0], lat: hangoutCoords[1] }
                        : null;
                    const km = distanceKm(hangoutLoc, loc);
                    return (
                      <div key={entry.user?.id || idx} className="small">
                        {entry.user?.username || "Someone"}
                        {km !== null ? ` - ${km.toFixed(2)} km from hangout` : ""}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

      </div>

      <div className="card-footer p-3">
        {isDetailLoading ? (
          <div className="text-body-secondary small">Loading details...</div>
        ) : (
          <div className="d-grid gap-2">
            {isCreator ? (
              <button type="button" className={primary} onClick={onEdit}>
                Edit hangout
              </button>
            ) : (
              <button
                type="button"
                className={primary}
                onClick={joinLeave}
                disabled={joining || isFull || isJoinRequestPending}
              >
                {joining ? "Updating..." : isJoined
                  ? "Leave"
                  : isFull
                    ? "Hangout full"
                    : isJoinRequestPending
                      ? "Request sent"
                      : isJoinApprovalRequired
                        ? "Request to join"
                        : "Join"}
              </button>
            )}
            {joinActionError ? (
              <div role="alert" className="text-danger small">{joinActionError}</div>
            ) : null}
            {isCreator && (
              <button type="button" className="btn btn-outline-danger text-wrap" onClick={onDelete}>
                Delete hangout
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
