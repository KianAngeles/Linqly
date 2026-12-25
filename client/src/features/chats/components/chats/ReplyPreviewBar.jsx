import ChatNotice from "./ChatNotice";

export default function ReplyPreviewBar({ replyingTo, onClose }) {
  if (!replyingTo) return null;
  return (
    <ChatNotice className="d-flex align-items-center gap-2">
      <div className="flex-grow-1 overflow-hidden">
        <div className="text-truncate fw-semibold">Replying to {replyingTo.senderName}</div>
        <div className="text-truncate">{replyingTo.text}</div>
      </div>
      <button type="button" className="btn-close flex-shrink-0" onClick={onClose} aria-label="Cancel reply" />
    </ChatNotice>
  );
}
