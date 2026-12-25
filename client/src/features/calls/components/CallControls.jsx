import micIcon from "../../../assets/icons/call-window-icons/mic.png";
import videoIcon from "../../../assets/icons/call-window-icons/video.png";

export default function CallControls({
  isMuted,
  isVideoOff,
  onToggleMute,
  onToggleVideo,
  onEndCall,
  disabled,
}) {
  return (
    <footer className="d-flex justify-content-center gap-2 p-2 p-md-3 border-top bg-body flex-shrink-0">
      <button
        type="button"
        className="btn btn-light border-secondary rounded-pill px-2 px-sm-3"
        onClick={onToggleMute}
        disabled={disabled}
        aria-pressed={isMuted}
        aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
      >
        <img src={micIcon} alt="" width="20" height="20" />
        {isMuted ? "Unmute" : "Mute"}
      </button>
      <button
        type="button"
        className="btn btn-light border-secondary rounded-pill px-2 px-sm-3"
        onClick={onToggleVideo}
        disabled={disabled}
        aria-pressed={isVideoOff}
        aria-label={isVideoOff ? "Enable camera" : "Disable camera"}
      >
        <img src={videoIcon} alt="" width="20" height="20" />
        {isVideoOff ? "Video on" : "Video off"}
      </button>
      <button type="button" className="btn btn-danger rounded-pill px-2 px-sm-3" onClick={onEndCall}>
        End call
      </button>
    </footer>
  );
}
