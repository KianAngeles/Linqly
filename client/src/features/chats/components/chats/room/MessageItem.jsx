import { Fragment, useEffect, useEffectEvent, useId, useRef } from "react";
import { MessageAvatar } from "./MessageList";
import { useDarkMode } from "../../../../../shared/ui/theme.js";
import CallLogMessage from "./CallLogMessage";
import GroupOngoingCallMessage from "../../../../calls/components/GroupOngoingCallMessage.jsx";
import GroupCallEndedMessage from "../../../../calls/components/GroupCallEndedMessage.jsx";
import { GROUP_CALLS_ENABLED } from "../../../../../shared/constants/featureFlags.js";

function ActionIcon({ type }) {
  if (type === "reply") {
    return (
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        className="d-block"
      >
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6.2 3.2 2.8 6.6l3.4 3.3M3.1 6.6h5.2c2.3 0 4.1 1.8 4.1 4.1v2"
        />
      </svg>
    );
  }
  if (type === "react") {
    return (
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        className="d-block"
      >
        <circle
          cx="8"
          cy="8"
          r="6.1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
        />
        <circle cx="5.8" cy="6.6" r="0.9" fill="currentColor" />
        <circle cx="10.2" cy="6.6" r="0.9" fill="currentColor" />
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M5.1 9.4c.8.9 1.8 1.3 2.9 1.3 1.1 0 2.1-.4 2.9-1.3"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      className="d-block"
    >
      <circle cx="8" cy="3.2" r="1.35" fill="currentColor" />
      <circle cx="8" cy="8" r="1.35" fill="currentColor" />
      <circle cx="8" cy="12.8" r="1.35" fill="currentColor" />
    </svg>
  );
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function MessageText({ message, renderMessageText }) {
  const lines = String(message.text || "").split("\n");
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {renderMessageText({ ...message, text: line })}
    </Fragment>
  ));
}

export default function MessageItem({
  message, isMine, showName, showAvatar, senderAvatar, sameSenderPrev,
  onReplyToggle, onReactToggle, onMoreToggle, onUnsend, onDeleteForMe,
  onDownloadFile, showPicker, showMoreMenu, canUnsend, canDeleteForMe,
  emojiOptions, reactedEmojis, onEmojiPick, renderMessageText, reactions,
  seenIndicator, onImageClick, onCallBack, ongoingGroupCallState, onJoinGroupCall,
  onReplyJump,
}) {
  const actions = useRef(null);
  const popup = useRef(null);
  const reactTrigger = useRef(null);
  const moreTrigger = useRef(null);
  const popupId = useId();
  const isCallLog = message.type === "call_log";
  const menuOpen = !isCallLog && (showPicker || (showMoreMenu && (canUnsend || canDeleteForMe)));
  const dark = useDarkMode();

  const dismiss = useEffectEvent(() => {
    if (showPicker) onReactToggle();
    else if (showMoreMenu) onMoreToggle();
  });

  useEffect(() => {
    if (!menuOpen) return;
    popup.current?.querySelector("button")?.focus();
    const outside = (event) => {
      if (!actions.current?.contains(event.target) && !popup.current?.contains(event.target)) dismiss();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [menuOpen, showPicker]);

  const restoreFocus = () => (showPicker ? reactTrigger : moreTrigger).current?.focus({ preventScroll: true });
  const stamp = new Date(message.createdAt || message.sentAt || message.updatedAt || NaN);
  const hasTime = Number.isFinite(stamp.getTime());
  const senderName = message.displayName || message.sender?.username || "Unknown";
  const preview = message.replyPreview?.text;
  const text = String(message.text || "").trim();
  const onlyEmoji = /^\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]*$/u.test(text);
  const bubbleClass = message.isDeletedMessage
    ? "bg-body-tertiary text-body-secondary fst-italic"
    : isMine ? (dark ? "bg-body-secondary text-body" : "text-bg-dark") : "bg-body-tertiary text-body";
  const actionClass = "btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary p-1 d-inline-flex align-items-center";

  function renderContent() {
    if (message.type === "image" && message.imageUrl) {
      const image = <img src={message.imageUrl} alt="Shared image" width="240" height="180" className="mw-100 object-fit-contain rounded-3" />;
      return onImageClick ? (
        <button type="button" className="focus-ring focus-ring-secondary btn p-0 mw-100" onClick={() => onImageClick(message)} aria-label="Open shared image">{image}</button>
      ) : (
        <a href={message.imageUrl} target="_blank" rel="noreferrer" className="mw-100">{image}</a>
      );
    }
    if (message.type === "video" && message.fileUrl) {
      return (
        <video width="280" className="mw-100 rounded-3" controls preload="metadata">
          <source src={message.fileUrl} type={message.fileType || "video/mp4"} />
          Your browser does not support the video tag.
        </video>
      );
    }
    if (message.type === "audio" && message.fileUrl) {
      return <audio className="mw-100" controls src={message.fileUrl} />;
    }
    if (message.type === "file" && message.fileUrl) {
      return (
        <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-start text-wrap text-break mw-100" onClick={onDownloadFile} disabled={message.pending}>
          <span className="d-block fw-semibold">{message.fileName || "File"}</span>
          <span className="d-block small text-body-secondary">{formatBytes(message.fileSize || 0)}</span>
        </button>
      );
    }
    if (isCallLog && (message.meta?.scope !== "group" || GROUP_CALLS_ENABLED)) {
      if (message.meta?.scope === "group" && message.meta?.status === "ongoing") {
        const current = ongoingGroupCallState?.callId &&
          String(ongoingGroupCallState.callId) === String(message.meta.callId)
          ? ongoingGroupCallState
          : null;
        const liveNames = current?.participants?.map((participant) => participant.name).filter(Boolean);
        return (
          <GroupOngoingCallMessage
            startedByName={current?.startedByName || message.meta.startedByName}
            participantCount={current?.participantCount ?? message.meta.participantCount}
            participantNames={liveNames?.length ? liveNames : current?.participantNames || message.meta.participantNames}
            createdAt={message.createdAt}
            onJoin={onJoinGroupCall}
            canJoin={Boolean(current && onJoinGroupCall)}
            isRinging={Boolean(current && !current.joinedUserIds?.includes(String(current.currentUserId)))}
          />
        );
      }
      if (message.meta?.scope === "group" && message.meta?.status === "ended") {
        return (
          <GroupCallEndedMessage
            endedByName={message.meta?.endedByName || "Unknown"}
            endedAt={message.meta?.endedAt || message.createdAt}
            durationSec={message.meta?.durationSec || 0}
          />
        );
      }
      return (
        <CallLogMessage
          status={message.meta?.callStatus}
          durationSec={message.meta?.durationSec || 0}
          createdAt={message.createdAt}
          onCallBack={onCallBack}
        />
      );
    }
    return (
      <div className={`rounded-3 px-2 py-1 mw-100 text-break ${onlyEmoji && !message.isDeletedMessage ? "fs-2" : bubbleClass}`}>
        <MessageText message={message} renderMessageText={renderMessageText} />
      </div>
    );
  }

  return (
    <div className={sameSenderPrev ? "pb-1" : "pt-1 pb-1"}>
      <div className={`d-flex align-items-start gap-2 ${isMine ? "justify-content-end" : ""}`}>
        {!isMine && <MessageAvatar src={senderAvatar} name={senderName} visible={showAvatar} />}
        <div
          className={`col-10 d-flex flex-column gap-1 ${isMine ? "align-items-end" : "align-items-start"}`}
          onKeyDown={(event) => {
            if (!menuOpen || event.key !== "Escape") return;
            event.stopPropagation();
            if (showPicker) onReactToggle();
            else onMoreToggle();
            restoreFocus();
          }}
        >
          {showName && <div className="small text-body-secondary text-break mw-100">{isMine ? "You" : senderName}</div>}
          {preview && (
            <div className="border-start border-2 ps-2 small text-body-secondary text-break mw-100">
              {onReplyJump ? (
                <button type="button" className="btn btn-link text-body text-start text-wrap text-break small p-0" onClick={onReplyJump}>
                  Replying to <strong>{message.replyPreview.senderUsername}</strong>: {preview}
                </button>
              ) : (
                <>Replying to <strong>{message.replyPreview.senderUsername}</strong>: {preview}</>
              )}
            </div>
          )}
          {renderContent()}
          <div className={`d-flex flex-wrap align-items-center gap-2 mw-100 ${isMine ? "justify-content-end" : ""}`}>
            {reactions}
            {hasTime && (
              <time className="small text-body-secondary" dateTime={stamp.toISOString()} title={stamp.toLocaleString()}>
                {stamp.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
              </time>
            )}
            {message.pending && <span className="small text-body-secondary">Sending…</span>}
            {!isCallLog && (
              <div ref={actions} className="d-inline-flex align-items-center gap-1" role="group" aria-label="Message actions">
                <button type="button" className={actionClass} aria-label="Reply" title="Reply" onClick={onReplyToggle}>
                  <ActionIcon type="reply" />
                </button>
                <button ref={reactTrigger} type="button" className={actionClass} aria-label="React" title="React" aria-expanded={Boolean(showPicker)} aria-controls={showPicker ? popupId : undefined} onClick={onReactToggle}>
                  <ActionIcon type="react" />
                </button>
                {(canUnsend || canDeleteForMe) && (
                  <button ref={moreTrigger} type="button" className={actionClass} aria-label="More message actions" title="More" aria-expanded={Boolean(showMoreMenu)} aria-controls={showMoreMenu ? popupId : undefined} onClick={onMoreToggle}>
                    <ActionIcon type="more" />
                  </button>
                )}
              </div>
            )}
          </div>
          {menuOpen && (
            <div
              ref={popup}
              id={popupId}
              className="d-flex flex-wrap gap-1 border rounded-3 bg-body p-1 mw-100"
              role="group"
              aria-label={showPicker ? "Choose a reaction" : "More message actions"}
            >
              {showPicker ? emojiOptions.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`btn btn-sm text-body p-1 border border-secondary focus-ring focus-ring-secondary ${reactedEmojis.has(emoji) ? "bg-body-secondary" : ""}`}
                  aria-pressed={reactedEmojis.has(emoji)}
                  onClick={() => { restoreFocus(); onEmojiPick(emoji); }}
                >
                  {emoji}
                </button>
              )) : (
                <>
                  {canUnsend && <button type="button" className="btn btn-sm btn-outline-danger text-wrap" onClick={() => { restoreFocus(); onMoreToggle(); onUnsend(); }}>Unsend</button>}
                  {canDeleteForMe && <button type="button" className="btn btn-sm btn-outline-danger text-wrap" onClick={() => { restoreFocus(); onMoreToggle(); onDeleteForMe(); }}>Delete for me</button>}
                </>
              )}
            </div>
          )}
        </div>
      </div>
      {seenIndicator && <div className="d-flex justify-content-end mt-1 pe-1">{seenIndicator}</div>}
    </div>
  );
}
