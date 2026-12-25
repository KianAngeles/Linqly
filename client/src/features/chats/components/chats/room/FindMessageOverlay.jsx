import { useRef } from "react";
import { MessageAvatar } from "./MessageList";

export default function FindMessageOverlay({
  isOpen, selectedChatId, onClose, findQuery, onFindQueryChange, onClearQuery,
  findResults, jumpToMessage, highlightMatches, resolveAvatarUrl,
}) {
  const input = useRef(null);
  if (!isOpen || !selectedChatId) return null;
  return (
    <section aria-label="Search messages" className="d-flex flex-column gap-2">
      <header className="d-flex align-items-center justify-content-between">
        <h2 className="h6 mb-0">Search</h2>
        <button type="button" className="btn-close" aria-label="Close search" onClick={onClose} />
      </header>
      <div className="input-group input-group-sm">
        <input
          ref={input}
          autoFocus
          type="search"
          className="form-control"
          aria-label="Search in conversation"
          placeholder="Search in conversation"
          value={findQuery}
          onChange={onFindQueryChange}
        />
        {findQuery && (
          <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => {
            onClearQuery();
            input.current?.focus();
          }}>Clear</button>
        )}
      </div>
      {findQuery && (
        <>
          <div className="small text-body-secondary" role="status">
            {findResults.length} results
          </div>
          <div className="list-group" aria-label="Message results">
            {!findResults.length && <p className="small text-body-secondary">No matches.</p>}
            {findResults.map((message) => (
              <button
                key={message.id || message._id}
                type="button"
                className="list-group-item list-group-item-action d-flex align-items-start gap-2 px-2 text-wrap text-break"
                onClick={() => jumpToMessage(message.id || message._id)}
              >
                <MessageAvatar src={resolveAvatarUrl(message.sender?.avatarUrl)} name={message.sender?.username} size={28} />
                <span className="overflow-hidden">
                  <span className="d-block fw-semibold">{message.sender?.username || "Unknown"}</span>
                  <span className="d-block small">
                    {highlightMatches(message.text || "", findQuery.trim()).map((part, index) =>
                      part.isMatch ? <mark key={index} className="fw-bold p-0">{part.text}</mark> : <span key={index}>{part.text}</span>
                    )}
                  </span>
                  <span className="d-block text-body-secondary small">
                    {new Date(message.createdAt || message.sentAt || message.updatedAt || Date.now()).toLocaleString()}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
