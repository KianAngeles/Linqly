import { useState } from "react";
import ParticipantMoreMenu from "./ParticipantMoreMenu";

export default function ParticipantCard({
  userId,
  name,
  role,
  avatarUrl,
  isMuted,
  isVideoOff,
  isMutedForMe,
  isVideoHiddenForMe,
  onToggleMuteForMe,
  onToggleHideVideoForMe,
  onViewProfile,
  isSpeaking,
  isLocal,
  media,
  auxMedia,
  showAdminActions = false,
  canForceMute = false,
  canRemoveFromCall = false,
  onForceMuteParticipant,
  onRemoveParticipant,
}) {
  const [failedAvatar, setFailedAvatar] = useState("");
  const showAvatar = isVideoOff || isVideoHiddenForMe;
  const initial = name?.trim().charAt(0).toUpperCase() || "?";

  return (
    <div className="col">
      <article className={`card h-100 p-2 gap-2 ${isSpeaking ? "border-success border-2" : ""}`}>
        <header className="d-flex align-items-center gap-1">
          <div className="d-flex flex-wrap gap-1 align-items-center small">
            <span className="badge text-bg-secondary">{isMuted ? "Mic off" : "Mic on"}</span>
            <span className="badge text-bg-secondary">{isVideoOff ? "Camera off" : "Camera on"}</span>
            {isMutedForMe && <span className="badge text-bg-secondary">Muted for me</span>}
            {isVideoHiddenForMe && <span className="badge text-bg-secondary">Hidden</span>}
            {isSpeaking && <span className="badge text-bg-success">Speaking</span>}
          </div>
          {!isLocal && (
            <ParticipantMoreMenu
              name={name}
              isMutedForMe={isMutedForMe}
              isVideoHiddenForMe={isVideoHiddenForMe}
              onToggleMuteForMe={() => onToggleMuteForMe(userId)}
              onToggleHideVideoForMe={() => onToggleHideVideoForMe(userId)}
              onViewProfile={() => onViewProfile(userId)}
              showAdminActions={showAdminActions}
              canForceMute={canForceMute}
              canRemoveFromCall={canRemoveFromCall}
              onForceMute={() => onForceMuteParticipant?.(userId)}
              onRemoveFromCall={() => onRemoveParticipant?.(userId)}
            />
          )}
        </header>

        <div className="ratio ratio-16x9">
          {!isVideoHiddenForMe && media}
          {showAvatar && (
            <div className="d-flex align-items-center justify-content-center bg-body-tertiary rounded-3">
              {avatarUrl && avatarUrl !== failedAvatar ? (
                <img
                  src={avatarUrl}
                  alt=""
                  width="96"
                  height="96"
                  className="rounded-circle object-fit-cover"
                  onError={() => setFailedAvatar(avatarUrl)}
                />
              ) : (
                <svg width="96" height="96" className="rounded-circle bg-body-secondary" aria-hidden="true">
                  <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor" className="fs-1 fw-semibold">
                    {initial}
                  </text>
                </svg>
              )}
            </div>
          )}
        </div>
        {auxMedia}
        <div className="d-flex align-items-center justify-content-between gap-2">
          <h2 className="h6 mb-0 text-break">{name}</h2>
          <span className="small text-body-secondary flex-shrink-0">{role}</span>
        </div>
      </article>
    </div>
  );
}
