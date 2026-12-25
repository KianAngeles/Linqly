import ParticipantCard from "./ParticipantCard";

export default function CallLayout({
  participants,
  localUserId,
  onToggleMuteForMe,
  onToggleHideVideoForMe,
  onViewProfile,
  localVideoRef,
  remoteVideoRef,
  remoteAudioRef,
  isGroupCall = false,
  isGroupAdmin = false,
  onForceMuteParticipant,
  onRemoveParticipant,
  bindGroupRemoteVideo,
  bindGroupRemoteAudio,
}) {
  return (
    <div className={`row g-3 row-cols-1 row-cols-md-2 ${participants.length > 2 ? "row-cols-xl-3" : ""}`}>
      {participants.map((participant) => {
        const isLocal = String(participant.userId) === String(localUserId);
        return (
          <ParticipantCard
            key={participant.userId}
            userId={participant.userId}
            name={participant.displayName}
            role={participant.role}
            avatarUrl={participant.avatarUrl}
            isMuted={participant.isMuted}
            isVideoOff={participant.isVideoOff}
            isSpeaking={participant.isSpeaking}
            isMutedForMe={participant.isMutedForMe}
            isVideoHiddenForMe={participant.isVideoHiddenForMe}
            onToggleMuteForMe={onToggleMuteForMe}
            onToggleHideVideoForMe={onToggleHideVideoForMe}
            onViewProfile={onViewProfile}
            isLocal={isLocal}
            media={
              isGroupCall && !isLocal ? (
                <video
                  ref={(node) => bindGroupRemoteVideo?.(participant.userId, node)}
                  autoPlay
                  playsInline
                  className="object-fit-contain rounded-3 bg-black"
                />
              ) : isLocal ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="object-fit-contain rounded-3 bg-black"
                />
              ) : (
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="object-fit-contain rounded-3 bg-black"
                />
              )
            }
            auxMedia={
              isGroupCall && !isLocal ? (
                <audio
                  ref={(node) => bindGroupRemoteAudio?.(participant.userId, node)}
                  autoPlay
                />
              ) : !isGroupCall && !isLocal && participant.isVideoHiddenForMe ? (
                <audio ref={remoteAudioRef} autoPlay />
              ) : null
            }
            showAdminActions={isGroupCall && isGroupAdmin && !isLocal}
            canForceMute={!participant.isMuted}
            canRemoveFromCall={participant.canBeRemoved !== false}
            onForceMuteParticipant={onForceMuteParticipant}
            onRemoveParticipant={onRemoveParticipant}
          />
        );
      })}
    </div>
  );
}
