import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useCall } from "../store/CallContext.jsx";
import { GROUP_CALLS_ENABLED } from "../../../shared/constants/featureFlags.js";
import { useDarkMode } from "../../../shared/ui/theme.js";

function useRingtone(callId) {
  useEffect(() => {
    const audio = new Audio("/sounds/ringtone.mp3");
    audio.loop = true;
    audio.volume = 0.6;

    function play() {
      audio.play().catch(() => {});
    }

    function removeUnlockListeners() {
      window.removeEventListener("pointerdown", play, true);
      window.removeEventListener("keydown", play, true);
    }

    // Capture gestures even when the dialog isolates them from underlying overlays.
    window.addEventListener("pointerdown", play, true);
    window.addEventListener("keydown", play, true);
    audio.addEventListener("playing", removeUnlockListeners, { once: true });
    play();

    return () => {
      removeUnlockListeners();
      audio.removeEventListener("playing", removeUnlockListeners);
      audio.pause();
      audio.currentTime = 0;
    };
  }, [callId]);
}

function IncomingDialog({ call, acceptCall, declineCall }) {
  const dialog = useRef(null);
  const acting = useRef(false);
  const titleId = useId();
  const dark = useDarkMode();
  const [failedImage, setFailedImage] = useState("");
  const name = call.peerName?.trim() || "Unknown";
  useRingtone(call.callId);

  useLayoutEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    // The shell closes its mobile drawer when a call arrives.
    const trigger = previous.closest("#navigation")
      ? document.querySelector('[aria-controls="navigation"]') || previous
      : previous;
    element.showModal();
    return () => {
      element.close();
      if (trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  async function respond(action) {
    if (acting.current) return;
    acting.current = true;
    try {
      await action();
    } finally {
      acting.current = false;
    }
  }

  function handleKey(event) {
    event.stopPropagation();
    if (event.key !== "Tab") return;
    const [accept, decline] = event.currentTarget.querySelectorAll("button");
    if (event.target === (event.shiftKey ? accept : decline)) {
      event.preventDefault();
      (event.shiftKey ? decline : accept).focus();
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="col-11 col-sm-7 col-md-5 col-lg-4 col-xl-3 bg-body text-body border rounded-4 p-0 shadow"
      onCancel={(event) => event.preventDefault()}
      onKeyDown={handleKey}
      onFocus={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="d-flex flex-column align-items-center gap-3 p-3 text-center">
        {call.peerAvatar && call.peerAvatar !== failedImage ? (
          <img
            src={call.peerAvatar}
            alt=""
            width="96"
            height="96"
            className="rounded-circle object-fit-cover border"
            onError={() => setFailedImage(call.peerAvatar)}
          />
        ) : (
          <svg width="96" height="96" className="rounded-circle bg-body-secondary" aria-hidden="true">
            <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor" className="fs-1 fw-bold">
              {name.charAt(0).toUpperCase()}
            </text>
          </svg>
        )}
        <h2 id={titleId} className="h5 mb-0 text-break w-100">
          {name} {call.scope === "group" ? "started a group call" : "is calling you"}
        </h2>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <button type="button" className={`btn btn-${dark ? "light" : "dark"} rounded-pill`} onClick={() => respond(acceptCall)}>
            Accept
          </button>
          <button type="button" className="btn btn-danger rounded-pill" onClick={() => respond(declineCall)}>
            Decline
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default function IncomingCallModal() {
  const { incomingCall, acceptCall, declineCall } = useCall();
  if (!incomingCall || (incomingCall.scope === "group" && !GROUP_CALLS_ENABLED)) return null;

  return <IncomingDialog call={incomingCall} acceptCall={acceptCall} declineCall={declineCall} />;
}
