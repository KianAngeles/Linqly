export default function ChatRoom({
  selectedChatId,
  emptyContent,
  messagesLoading,
  header,
  topContent,
  messageList,
  typingIndicator,
  replyPreview,
  composerTopContent,
  composer,
  viewportRef,
  onTimelineScroll,
}) {
  return (
    <section aria-label="Conversation" className="h-100 d-flex flex-column overflow-hidden position-relative border rounded-3 bg-body p-2">
      {!selectedChatId ? (
        emptyContent || <p className="text-body-secondary mb-0">Select a chat to start.</p>
      ) : (
        <>
          {header}
          {topContent}
          <div
            ref={viewportRef}
            data-message-viewport
            className="rounded p-2 mb-2 flex-grow-1 position-relative z-1 overflow-y-auto"
            aria-busy={messagesLoading}
            onScroll={onTimelineScroll}
          >
            {messagesLoading ? <p role="status" className="text-body-secondary">Loading messages…</p> : messageList}
          </div>
          {typingIndicator}
          <div className="border-top pt-2 flex-shrink-0">
            {replyPreview}
            {composerTopContent}
            {composer}
          </div>
        </>
      )}
    </section>
  );
}
