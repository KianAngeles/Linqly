import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../../../store/AuthContext";
import { chatsApi } from "../../api/chats.api";
import { friendsApi } from "../../../../api/friends.api";
import { messagesApi } from "../../api/messages.api";
import { socket } from "../../../../shared/realtime/socket.js";
import { getDisplayName } from "../../utils/chats/users";
import { formatTimeLabel } from "../../utils/chats/formatting";
import { REACTION_EMOJIS, getMessageTimestamp, renderMessageText } from "../../utils/chats/messages";
import useReadReceipts, { resolveSeenByMessage } from "../../hooks/chats/useReadReceipts";
import { loadChatSettings } from "../../utils/chatSettings";
import MessageItem from "../chats/room/MessageItem";
import MessageList, { EmptyTimeline, MessageAvatar, MessageEntry } from "../chats/room/MessageList";
import useMessageTimeline from "../../hooks/chats/useMessageTimeline";
import MessageReactions from "../chats/room/MessageReactions";
import ChatNotice from "../chats/ChatNotice";
import ReplyPreviewBar from "../chats/ReplyPreviewBar";
import MessageComposer from "../chats/MessageComposer";
import darkMessageIcon from "../../../../assets/icons/dark-message.png";
import callIcon from "../../../../assets/icons/call.png";
import { useNavigate } from "react-router-dom";
import { useCall } from "../../../calls/store/CallContext.jsx";
import { isChatUnread, markChatRead, useChatsStore } from "../../store/chatsStore";

const MAX_OPEN = 3;
const HIDE_LAUNCHER = "(max-width: 1250px)";
const DESKTOP = "(min-width: 992px)";

function readLayout() {
  return {
    showLauncher: !window.matchMedia(HIDE_LAUNCHER).matches,
    compact: !window.matchMedia(DESKTOP).matches,
  };
}

function resolveAvatarUrl(url) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${import.meta.env.VITE_API_URL}${url}`;
}

function MiniChatWindow({
  chatId,
  title,
  avatarUrl,
  isDirect,
  peerId,
  peerName,
  peerAvatar,
  accessToken,
  user,
  isMinimized,
  compact,
  onMinimize,
  onClose,
  historyOnly = false,
  restriction,
}) {
  const navigate = useNavigate();
  const { startCall, isInCall } = useCall();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);
  const [reactOpenFor, setReactOpenFor] = useState(null);
  const [moreOpenFor, setMoreOpenFor] = useState(null);
  const [hiddenMessageIds, setHiddenMessageIds] = useState(new Set());
  const [stickToBottom, setStickToBottom] = useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [isHistoryOnly, setIsHistoryOnly] = useState(Boolean(historyOnly));
  const [messageLoad, setMessageLoad] = useState({ loading: true, error: "" });
  const [historyError, setHistoryError] = useState("");
  const messageVersion = useRef(0);
  const pendingQueueRef = useRef([]);
  const pendingUrlsRef = useRef(new Map());
  const composerDisabled = isHistoryOnly || Boolean(restriction);
  useLayoutEffect(() => {
    const urls = pendingUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      pendingQueueRef.current = [];
    };
  }, [chatId]);
  const lastCallRef = useRef(0);
  const nextCursorRef = useRef(null);
  const loadingOlderRef = useRef(false);

  const loadWindowMessages = useCallback(async () => {
    if (!accessToken || !chatId) return;
    const version = ++messageVersion.current;
    try {
      const data = await messagesApi.list(accessToken, chatId);
      if (version !== messageVersion.current) return;
      setMessages([...(data.messages || [])].reverse());
      nextCursorRef.current = data?.nextCursor || null;
      setMessageLoad({ loading: false, error: "" });
    } catch (error) {
      if (version === messageVersion.current) {
        setMessageLoad({ loading: false, error: error.message || "Unable to load messages." });
      }
    }
  }, [accessToken, chatId]);

  useEffect(() => {
    if (!accessToken || !chatId) return;
    setIsLoadingOlder(false);
    nextCursorRef.current = null;
    loadingOlderRef.current = false;
    loadWindowMessages();
    return () => { messageVersion.current += 1; };
  }, [accessToken, chatId, loadWindowMessages]);

  useEffect(() => {
    setIsHistoryOnly(Boolean(historyOnly));
  }, [historyOnly]);

  useEffect(() => {
    if (!chatId) return;
    socket.emit("chat:join", { chatId });
    const onNew = (msg) => {
      if (String(msg.chatId) !== String(chatId)) return;
      const senderId = msg.sender?.id || msg.senderId;
      const isMine = String(senderId) === String(user?.id);
      const msgType = msg.type || "text";
      if (isMine && pendingQueueRef.current.length > 0) {
        const pendingIdx = pendingQueueRef.current.findIndex(
          (item) => (item.type || "text") === msgType
        );
        if (pendingIdx !== -1) {
          const [{ tempId }] = pendingQueueRef.current.splice(pendingIdx, 1);
          const tempUrl = pendingUrlsRef.current.get(tempId);
          if (tempUrl) {
            URL.revokeObjectURL(tempUrl);
            pendingUrlsRef.current.delete(tempId);
          }
          setMessages((prev) => {
            const hasTemp = prev.some(
              (m) => String(m.id || m._id) === String(tempId)
            );
            const replaced = prev.map((m) =>
              String(m.id || m._id) === String(tempId) ? msg : m
            );
            return hasTemp ? replaced : [...prev, msg];
          });
          return;
        }
      }
      setMessages((prev) => [...prev, msg]);
    };
    socket.on("message:new", onNew);
    return () => socket.off("message:new", onNew);
  }, [chatId]);

  useEffect(() => {
    if (!accessToken || !chatId) return undefined;

    const handleChatRemoved = (payload) => {
      if (String(payload?.chatId || "") !== String(chatId)) return;
      setIsHistoryOnly(true);
    };

    const handleNotificationRefresh = (payload) => {
      const type = String(payload?.type || "");
      const refreshedChatId = String(payload?.chatId || "");
      if (type !== "group_added_you" || refreshedChatId !== String(chatId)) return;
      setIsHistoryOnly(false);
      socket.emit("chat:join", { chatId: refreshedChatId }, (reply) => {
        if (!reply?.ok) return;
        loadWindowMessages();
      });
    };

    socket.on("chat:removed", handleChatRemoved);
    socket.on("notifications:refresh", handleNotificationRefresh);

    return () => {
      socket.off("chat:removed", handleChatRemoved);
      socket.off("notifications:refresh", handleNotificationRefresh);
    };
  }, [accessToken, chatId, loadWindowMessages]);

  useEffect(() => {
    const onReaction = (payload) => {
      if (String(payload.chatId) !== String(chatId)) return;
      setMessages((prev) =>
        prev.map((m) =>
          String(m.id || m._id) === String(payload.messageId)
            ? { ...m, reactions: payload.reactions }
            : m
        )
      );
    };
    const onDeleted = (payload) => {
      if (String(payload.chatId) !== String(chatId)) return;
      setMessages((prev) =>
        prev.map((m) =>
          String(m.id || m._id) === String(payload.messageId)
            ? {
                ...m,
                type: "system",
                text: payload.systemText || "Message deleted",
                imageUrl: null,
                replyTo: null,
                replyPreview: null,
                reactions: [],
                mentions: [],
                createdAt: payload.createdAt || m.createdAt,
              }
            : m
        )
      );
    };
    socket.on("message:reaction", onReaction);
    socket.on("message:deleted", onDeleted);
    return () => {
      socket.off("message:reaction", onReaction);
      socket.off("message:deleted", onDeleted);
    };
  }, [chatId]);

  const loadOlderMessages = async () => {
    const cursor = nextCursorRef.current;
    if (!accessToken || !chatId || !cursor) return;
    if (loadingOlderRef.current) return;

    const version = messageVersion.current;
    loadingOlderRef.current = true;
    setHistoryError("");
    setIsLoadingOlder(true);
    try {
      const data = await messagesApi.list(accessToken, chatId, cursor);
      if (version !== messageVersion.current) return;
      const older = [...(data.messages || [])].reverse();
      const next = data?.nextCursor || null;
      nextCursorRef.current = next;

      if (older.length > 0) {
        setMessages((prev) => {
          const existing = new Set(prev.map((m) => String(m.id || m._id)));
          const dedupedOlder = older.filter(
            (m) => !existing.has(String(m.id || m._id))
          );
          return dedupedOlder.length > 0 ? [...dedupedOlder, ...prev] : prev;
        });

      }
    } catch (error) {
      if (version === messageVersion.current) setHistoryError(error.message || "Unable to load older messages.");
    } finally {
      loadingOlderRef.current = false;
      setIsLoadingOlder(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (composerDisabled) return;
    const clean = String(text || "").trim();
    if (!clean) return;
    setText("");
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    pendingQueueRef.current.push({ tempId, type: "text" });
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        chatId,
        sender: { id: user?.id, username: user?.username },
        type: "text",
        text: clean,
        createdAt: new Date().toISOString(),
        pending: true,
      },
    ]);
    try {
      await messagesApi.send(accessToken, chatId, clean, replyingTo?.id || null);
      setReplyingTo(null);
    } catch (error) {
      setText((previous) => previous || text);
      pendingQueueRef.current = pendingQueueRef.current.filter(
        (item) => item.tempId !== tempId
      );
      setMessages((prev) =>
        prev.filter((m) => String(m.id || m._id) !== String(tempId))
      );
      return error.message || "Unable to send. Try again.";
    }
  };

  const handleSendQuick = async (value) => {
    if (composerDisabled) return;
    const clean = String(value || "").trim();
    if (!clean) return;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    pendingQueueRef.current.push({ tempId, type: "text" });
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        chatId,
        sender: { id: user?.id, username: user?.username },
        type: "text",
        text: clean,
        createdAt: new Date().toISOString(),
        pending: true,
      },
    ]);
    try {
      await messagesApi.send(accessToken, chatId, clean, null);
    } catch (error) {
      pendingQueueRef.current = pendingQueueRef.current.filter(
        (item) => item.tempId !== tempId
      );
      setMessages((prev) =>
        prev.filter((m) => String(m.id || m._id) !== String(tempId))
      );
      return error.message || "Unable to send. Try again.";
    }
  };

  const handleSendImage = async (file) => {
    if (composerDisabled) return;
    if (!file) return;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const previewUrl = URL.createObjectURL(file);
    const isImage = file.type?.startsWith("image/");
    const isVideo = file.type?.startsWith("video/");
    const attachmentType = isImage ? "image" : isVideo ? "video" : "file";
    pendingQueueRef.current.push({ tempId, type: attachmentType });
    pendingUrlsRef.current.set(tempId, previewUrl);
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        chatId,
        sender: { id: user?.id, username: user?.username },
        type: attachmentType,
        imageUrl: isImage ? previewUrl : "",
        fileUrl: !isImage ? previewUrl : "",
        fileName: file.name || "file",
        fileType: file.type || "",
        fileSize: file.size || 0,
        createdAt: new Date().toISOString(),
        pending: true,
      },
    ]);
    try {
      const upload = isImage ? messagesApi.sendImage : messagesApi.sendFile;
      await upload(accessToken, chatId, file, replyingTo?.id || null);
      setReplyingTo(null);
    } catch (error) {
      pendingQueueRef.current = pendingQueueRef.current.filter(
        (item) => item.tempId !== tempId
      );
      const tempUrl = pendingUrlsRef.current.get(tempId);
      if (tempUrl) {
        URL.revokeObjectURL(tempUrl);
        pendingUrlsRef.current.delete(tempId);
      }
      setMessages((prev) =>
        prev.filter((m) => String(m.id || m._id) !== String(tempId))
      );
      return error.message || "Unable to send. Try again.";
    }
  };

  const handleSendVoice = async (file) => {
    if (composerDisabled) return;
    if (!file) return;
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const previewUrl = URL.createObjectURL(file);
    pendingQueueRef.current.push({ tempId, type: "audio" });
    pendingUrlsRef.current.set(tempId, previewUrl);
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        chatId,
        sender: { id: user?.id, username: user?.username },
        type: "audio",
        fileUrl: previewUrl,
        fileName: file.name || "voice",
        fileType: file.type || "",
        fileSize: file.size || 0,
        createdAt: new Date().toISOString(),
        pending: true,
      },
    ]);
    try {
      await messagesApi.sendVoice(accessToken, chatId, file, replyingTo?.id || null);
      setReplyingTo(null);
    } catch (error) {
      pendingQueueRef.current = pendingQueueRef.current.filter(
        (item) => item.tempId !== tempId
      );
      const tempUrl = pendingUrlsRef.current.get(tempId);
      if (tempUrl) {
        URL.revokeObjectURL(tempUrl);
        pendingUrlsRef.current.delete(tempId);
      }
      setMessages((prev) =>
        prev.filter((m) => String(m.id || m._id) !== String(tempId))
      );
      return error.message || "Unable to send. Try again.";
    }
  };

  function myReactionEmoji(m) {
    const mine = (m.reactions || []).find(
      (r) => String(r.userId) === String(user?.id)
    );
    return mine?.emoji || null;
  }

  const handleCall = (e) => {
    e?.preventDefault?.();
    if (!isDirect || !peerId || !chatId) return;
    if (isInCall) return;
    const now = Date.now();
    if (now - lastCallRef.current < 500) return;
    lastCallRef.current = now;
    startCall({
      chatId,
      peerId,
      peerName,
      peerAvatar,
      caller: user,
    });
  };

  async function unsendMessage(messageId) {
    if (!confirm("Unsend this message?")) return;
    try {
      await messagesApi.delete(accessToken, messageId);
      setMoreOpenFor(null);
    } catch {
      // ignore
    }
  }

  function deleteForMe(messageId) {
    setHiddenMessageIds((prev) => {
      const next = new Set(prev);
      next.add(String(messageId));
      return next;
    });
    setMoreOpenFor(null);
  }

  async function downloadFileMessage(messageId, fileName) {
    if (!messageId) return;
    try {
      const blob = await messagesApi.downloadFile(accessToken, messageId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName || "file";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  const visibleMessages = messages.filter(
    (m) => String(m.chatId) === String(chatId) && !hiddenMessageIds.has(String(m.id || m._id))
  );
  const visibleMessageIds = new Set(visibleMessages.map((message) => String(message.id || message._id)));
  const timeline = useMessageTimeline({
    scope: chatId,
    messages: visibleMessages,
    active: !isMinimized,
    onBottomChange: setStickToBottom,
    onReachTop: loadOlderMessages,
  });
  const readReceiptsEnabled = loadChatSettings(chatId)?.readReceipts !== false;
  const { readMapForChat } = useReadReceipts({
    accessToken,
    chatId,
    userId: user?.id,
    messages: visibleMessages,
    isAtBottom: stickToBottom,
    isActive: !isMinimized,
    enabled: readReceiptsEnabled,
  });
  const seenReadersByMessage = useMemo(
    () =>
      resolveSeenByMessage({
        messages: visibleMessages,
        readMapForChat,
        currentUserId: user?.id,
      }),
    [readMapForChat, user?.id, visibleMessages]
  );
  const memberDirectory = useMemo(() => {
    const map = new Map();
    visibleMessages.forEach((m) => {
      const sender = m?.sender || null;
      const sid = sender?.id || sender?._id;
      if (sid) map.set(String(sid), sender);
    });
    if (user?.id) {
      map.set(String(user.id), user);
    }
    return map;
  }, [visibleMessages, user]);

  function renderSeenAvatar(member, size, title) {
    return <MessageAvatar src={resolveAvatarUrl(member?.avatarUrl || "")} name={member?.username} size={size} label={title} />;
  }
  const nicknamesMap = {};

  const emptyIntroName = String(title || "User").trim() || "User";
  const emptyIntroHandle = emptyIntroName.replace(/\s+/g, "").toLowerCase();

  return (
    <section
      aria-label={title}
      data-chat-window={chatId}
      className={isMinimized
        ? `d-flex align-items-center gap-1 bg-body border shadow rounded-pill p-1 pe-auto ${compact ? "order-last" : ""}`
        : `d-flex flex-column bg-body border shadow rounded-3 pe-auto h-75 overflow-auto ${compact ? "col-12 order-first" : "col-4 flex-shrink-1"}`}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        if (isMinimized) onClose();
        else onMinimize();
      }}
    >
      {isMinimized ? (
        <>
          <button type="button" className="focus-ring focus-ring-secondary btn rounded-circle p-0" aria-label={`Restore ${title}`} data-window-focus onClick={onMinimize}>
            <MessageAvatar src={avatarUrl} name={title} size={36} />
          </button>
          <button type="button" className="btn-close me-1" aria-label={`Close ${title}`} onClick={onClose} />
        </>
      ) : (
        <>
          <header className="d-flex align-items-center gap-1 p-2 border-bottom flex-shrink-0">
            <MessageAvatar src={avatarUrl} name={title} size={28} />
            <button
              type="button"
              className="focus-ring focus-ring-secondary btn btn-sm text-body flex-grow-1 overflow-hidden justify-content-start px-1"
              data-window-focus
              title={title}
              onClick={() => navigate(`/app/chats/${chatId}`)}
            >
              <span className="text-truncate">{title}</span>
            </button>
            {isDirect && (
              <button type="button" className="btn btn-sm btn-light p-2" onClick={handleCall} disabled={isInCall} title="Start call">
                <img src={callIcon} width="16" height="16" alt="Start call" />
              </button>
            )}
            <button type="button" className="focus-ring focus-ring-secondary btn btn-sm text-body p-2" onClick={onMinimize} title="Minimize" aria-label={`Minimize ${title}`}>−</button>
            <button type="button" className="btn-close" onClick={onClose} title="Close" aria-label={`Close ${title}`} />
          </header>
          {isLoadingOlder && <p role="status" className="small text-body-secondary mb-0 px-2">Loading older messages…</p>}
          {historyError && (
            <p role="alert" className="small text-danger mb-0 px-2">
              {historyError} <button type="button" className="btn btn-sm btn-link" onClick={loadOlderMessages}>Retry</button>
            </p>
          )}
          <div className="overflow-y-auto flex-grow-1 p-2" data-message-viewport ref={timeline.viewportRef} onScroll={timeline.onScroll} aria-busy={messageLoad.loading}>
            {messageLoad.loading ? <p role="status" className="small text-body-secondary">Loading messages…</p> : messageLoad.error ? (
              <p role="alert" className="small text-danger">{messageLoad.error}</p>
            ) : visibleMessages.length === 0 ? (
              <EmptyTimeline avatar={avatarUrl} name={emptyIntroName} handle={emptyIntroHandle} />
            ) : (
              <MessageList items={visibleMessages.map((m, idx) => {
              const isDeletedMessage =
                String(m.type) === "system" ||
                /deleted a message/i.test(String(m.text || ""));

              const isMine = String(m.sender?.id) === String(user?.id);
              const displayName = getDisplayName(m.sender, nicknamesMap);
              const imageUrl = m.imageUrl
                ? m.imageUrl.startsWith("http://") || m.imageUrl.startsWith("https://")
                  ? m.imageUrl
                  : `${import.meta.env.VITE_API_URL}${m.imageUrl}`
                : "";
              const fileUrl = m.fileUrl
                ? m.fileUrl.startsWith("http://") || m.fileUrl.startsWith("https://")
                  ? m.fileUrl
                  : `${import.meta.env.VITE_API_URL}${m.fileUrl}`
                : "";
              const prevMsg = visibleMessages[idx - 1];
              const prevTime = prevMsg ? getMessageTimestamp(prevMsg) : null;
              const currTime = getMessageTimestamp(m);
              const timeDiffMinutes =
                prevTime && currTime
                  ? Math.abs(
                      (new Date(currTime).getTime() - new Date(prevTime).getTime()) / 60000
                    )
                  : null;
              const showTimestamp =
                !prevMsg || (timeDiffMinutes !== null && timeDiffMinutes >= 30);
              const sameSenderPrev =
                prevMsg &&
                prevMsg.type !== "system" &&
                String(prevMsg.sender?.id) === String(m.sender?.id);
              const nextMsg = visibleMessages[idx + 1];
              const nextTime = nextMsg ? getMessageTimestamp(nextMsg) : null;
              const nextTimeDiffMinutes =
                currTime && nextTime
                  ? Math.abs(
                      (new Date(nextTime).getTime() - new Date(currTime).getTime()) / 60000
                    )
                  : null;
              const nextShowTimestamp =
                !nextMsg || (nextTimeDiffMinutes !== null && nextTimeDiffMinutes >= 30);
              const nextIsSystem = nextMsg && String(nextMsg.type) === "system";
              const sameSenderNext =
                nextMsg && String(nextMsg.sender?.id) === String(m.sender?.id);
              const isBlockEnd =
                !nextMsg || nextIsSystem || !sameSenderNext || nextShowTimestamp;
              const showAvatar = !isMine && isBlockEnd;
              const senderAvatar = m.sender?.avatarUrl
                ? m.sender.avatarUrl.startsWith("http://") ||
                  m.sender.avatarUrl.startsWith("https://")
                  ? m.sender.avatarUrl
                  : `${import.meta.env.VITE_API_URL}${m.sender.avatarUrl}`
                : "";
              const hasReactions = (m.reactions || []).length > 0;
              const reactionsSummary = Object.entries(
                (m.reactions || []).reduce((acc, r) => {
                  if (!r?.emoji) return acc;
                  acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                  return acc;
                }, {})
              );
              const messageId = m.id || m._id;
              const showPicker = String(reactOpenFor) === String(messageId);
              const showMoreMenu = String(moreOpenFor) === String(messageId);
              const reactedEmojis = new Set(
                (m.reactions || [])
                  .filter((r) => String(r.userId) === String(user?.id))
                  .map((r) => r.emoji)
                  .filter(Boolean)
              );

              const reactions = hasReactions && reactionsSummary.length > 0 && (
                <MessageReactions
                  reactionsSummary={reactionsSummary}
                />
              );
              let seenIndicator = null;
              if (readReceiptsEnabled && !isDeletedMessage) {
                const readersForMessage =
                  seenReadersByMessage.get(String(messageId)) || [];
                if (readersForMessage.length > 0) {
                const members = readersForMessage.map((r) => {
                  const member = memberDirectory.get(String(r.userId));
                  return (
                    member || {
                      id: r.userId,
                      username: "User",
                      avatarUrl: "",
                    }
                  );
                });
                  const visibleMembers = members.slice(0, 6);
                  const remaining = Math.max(
                    0,
                    members.length - visibleMembers.length
                  );
                  const names = members
                    .map((m) => m?.username || "Someone")
                    .join(", ");
                  if (visibleMembers.length === 1) {
                    const seenTime = readersForMessage[0]?.readAt
                      ? new Date(readersForMessage[0].readAt).toLocaleTimeString(
                          [],
                          {
                            hour: "numeric",
                            minute: "2-digit",
                          }
                        )
                      : "";
                    const title = seenTime ? `Seen at ${seenTime}` : "Seen";
                    seenIndicator = (
                      <div className="d-inline-flex align-items-center gap-1">
                        {renderSeenAvatar(visibleMembers[0], 16, title)}
                      </div>
                    );
                  } else {
                    seenIndicator = (
                      <div
                        className="d-inline-flex flex-wrap align-items-center gap-1"
                        title={names ? `Seen by ${names}` : "Seen"}
                      >
                        {visibleMembers.map((m) => (
                          <span key={m.id || m._id || m.username}>
                            {renderSeenAvatar(
                              m,
                              14,
                              m.username ? `Seen by ${m.username}` : "Seen"
                            )}
                          </span>
                        ))}
                        {remaining > 0 && (
                          <div className="badge text-bg-secondary rounded-pill">+{remaining}</div>
                        )}
                      </div>
                    );
                  }
                }
              }

              if (String(m.type) === "system") {
                const label = String(m.text || "").trim();
                return (
                  <MessageEntry key={messageId || idx} id={messageId} highlighted={timeline.highlightedId === String(messageId)}>
                    <p className="text-center text-body-secondary small text-break my-2">{label}</p>
                  </MessageEntry>
                );
              }

              return (
                <MessageEntry
                  key={messageId || idx}
                  id={messageId}
                  highlighted={timeline.highlightedId === String(messageId)}
                  timestamp={showTimestamp ? formatTimeLabel(currTime) : undefined}
                >
                  <MessageItem
                    message={{
                      ...m,
                      imageUrl,
                      fileUrl,
                      isDeletedMessage,
                      displayName,
                    }}
                    isMine={isMine}
                    showName={showTimestamp || !sameSenderPrev}
                    showAvatar={showAvatar}
                    senderAvatar={senderAvatar}
                    sameSenderPrev={sameSenderPrev}
                    onDownloadFile={() =>
                      downloadFileMessage(messageId, m.fileName || "file")
                    }
                    onReplyToggle={() =>
                      setReplyingTo((prev) => {
                        if (prev && String(prev.id) === String(messageId)) return null;
                        return {
                          id: messageId,
                          senderName: displayName || "Unknown",
                          text: m.text,
                        };
                      })
                    }
                    onReactToggle={() => {
                      setReactOpenFor((prev) => String(prev) === String(messageId) ? null : messageId);
                      setMoreOpenFor(null);
                    }}
                    onMoreToggle={() => {
                      setMoreOpenFor((prev) => String(prev) === String(messageId) ? null : messageId);
                      setReactOpenFor(null);
                    }}
                    onUnsend={() => unsendMessage(messageId)}
                    onDeleteForMe={() => deleteForMe(messageId)}
                    showPicker={showPicker}
                    showMoreMenu={showMoreMenu}
                    canUnsend={isMine}
                    canDeleteForMe
                    emojiOptions={REACTION_EMOJIS}
                    reactedEmojis={reactedEmojis}
                    onEmojiPick={(emoji) => {
                      const current = myReactionEmoji(m);
                      if (current === emoji) {
                        messagesApi.unreact(accessToken, messageId).catch(() => {});
                      } else {
                        messagesApi.react(accessToken, messageId, emoji).catch(() => {});
                      }
                      setReactOpenFor(null);
                    }}
                    renderMessageText={renderMessageText}
                    onReplyJump={visibleMessageIds.has(String(m.replyTo)) ? () => timeline.jumpToMessage(m.replyTo) : undefined}
                    reactions={reactions}
                    seenIndicator={seenIndicator}
                  />
                </MessageEntry>
              );
              })} />
            )}
          </div>
          <ReplyPreviewBar
            replyingTo={replyingTo}
            onClose={() => setReplyingTo(null)}
          />
          <div className="border-top p-1 position-relative z-2 flex-shrink-0">
            {isHistoryOnly ? (
              <ChatNotice tone="muted">
                You were removed from this chat. You can read past messages only.
              </ChatNotice>
            ) : null}
            {restriction && <ChatNotice tone="muted">{restriction}</ChatNotice>}
            <MessageComposer
              key={`${chatId}:${composerDisabled}`}
              text={text}
              onChangeText={setText}
              API_BASE={import.meta.env.VITE_API_URL}
              onSend={handleSend}
              onSendQuick={handleSendQuick}
              onSendImage={handleSendImage}
              onSendVoice={handleSendVoice}
              placeholder="Aa"
              hideMicWhenTyping
              disabled={composerDisabled}
            />
          </div>
        </>
      )}
    </section>
  );
}

export default function UniversalChat() {
  const { user, accessToken } = useAuth();
  const [panelOpen, setPanelOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { chats, setChats, unreadChatsCount } = useChatsStore(user?.id);
  const [friends, setFriends] = useState([]);
  const [openChats, setOpenChats] = useState([]);
  const launcher = useRef(null);
  const panel = useRef(null);
  const windows = useRef(null);
  const focusRequest = useRef(null);
  const creating = useRef(new Set());
  const [compactId, setCompactId] = useState("");
  const [layout, setLayout] = useState(readLayout);

  useEffect(() => {
    const narrow = window.matchMedia(HIDE_LAUNCHER);
    const desktop = window.matchMedia(DESKTOP);
    function resize() {
      setLayout({ showLauncher: !narrow.matches, compact: !desktop.matches });
      if (narrow.matches) setPanelOpen(false);
    }
    narrow.addEventListener("change", resize);
    desktop.addEventListener("change", resize);
    return () => {
      narrow.removeEventListener("change", resize);
      desktop.removeEventListener("change", resize);
    };
  }, []);

  useLayoutEffect(() => {
    const request = focusRequest.current;
    if (!request) return;
    focusRequest.current = null;
    const targets = [...windows.current.querySelectorAll("[data-chat-window]")];
    const target = targets.find((node) => node.dataset.chatWindow === request.id);
    const button = target?.querySelector("[data-window-focus]") || launcher.current ||
      targets.at(-1)?.querySelector("[data-window-focus]");
    button?.focus({ preventScroll: true });
  }, [openChats]);

  useEffect(() => {
    if (!panelOpen) return;
    function dismiss(event) {
      if (!panel.current?.contains(event.target) && !launcher.current?.contains(event.target)) {
        setPanelOpen(false);
      }
    }
    function escape(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setPanelOpen(false);
      launcher.current?.focus();
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [panelOpen]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    chatsApi.list(accessToken)
      .then((data) => { if (active) setChats(data.chats || []); })
      .catch(() => {});
    friendsApi.list(accessToken)
      .then((data) => { if (active) setFriends(data.friends || []); })
      .catch(() => {});
    return () => { active = false; };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return undefined;

    const handleChatRemoved = (payload) => {
      const removedChatId = String(payload?.chatId || "");
      if (!removedChatId) return;
      setChats((prev) =>
        prev.map((chat) =>
          String(chat._id) === removedChatId
            ? {
                ...chat,
                historyOnly: true,
              }
            : chat
        )
      );
      setOpenChats((prev) =>
        prev.map((chat) =>
          String(chat.chatId) === removedChatId
            ? {
                ...chat,
                historyOnly: true,
              }
            : chat
        )
      );
    };

    const handleNotificationRefresh = (payload) => {
      const eventType = String(payload?.type || "");
      const refreshedChatId = String(payload?.chatId || "");
      if (eventType !== "group_added_you" || !refreshedChatId) return;
      setChats((prev) =>
        prev.map((chat) =>
          String(chat._id) === refreshedChatId
            ? {
                ...chat,
                historyOnly: false,
              }
            : chat
        )
      );
      setOpenChats((prev) =>
        prev.map((chat) =>
          String(chat.chatId) === refreshedChatId
            ? {
                ...chat,
                historyOnly: false,
              }
            : chat
        )
      );
    };

    socket.on("chat:removed", handleChatRemoved);
    socket.on("notifications:refresh", handleNotificationRefresh);
    return () => {
      socket.off("chat:removed", handleChatRemoved);
      socket.off("notifications:refresh", handleNotificationRefresh);
    };
  }, [accessToken, setChats]);

  const filteredChats = useMemo(() => {
    const q = String(search || "").trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c) => {
      const title = String(c.displayName || "").toLowerCase();
      const lastText = String(c.lastMessageText || "").toLowerCase();
      return title.includes(q) || lastText.includes(q);
    });
  }, [chats, search]);

  const filteredFriends = useMemo(() => {
    const q = String(search || "").trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => {
      const label = String(f.user?.username || f.user?.email || "").toLowerCase();
      return label.includes(q);
    });
  }, [friends, search]);

  const openChat = (chat) => {
    if (!chat?._id) return;
    setPanelOpen(false);
    setCompactId(String(chat._id));
    focusRequest.current = { id: String(chat._id) };
    const isDirect = chat.type === "direct";
    const peerUser = isDirect ? chat.otherUser || null : null;
    setOpenChats((prev) => {
      const existing = prev.find((c) => String(c.chatId) === String(chat._id));
      const nextChat = {
        chatId: String(chat._id),
        title: chat.displayName || existing?.title || "Chat",
        avatarUrl: resolveAvatarUrl(isDirect ? peerUser?.avatarUrl : chat.avatarUrl),
        isDirect,
        peerId: peerUser?.id || peerUser?._id || "",
        peerName: peerUser?.username || peerUser?.displayName || "",
        peerAvatar: resolveAvatarUrl(peerUser?.avatarUrl),
        isMinimized: false,
        historyOnly: Boolean(chat.historyOnly),
      };

      const withoutExisting = prev.filter((c) => String(c.chatId) !== String(chat._id));
      const ordered = [...withoutExisting, nextChat];
      return ordered.slice(-MAX_OPEN);
    });
    markChatRead(
      chat._id,
      chat.lastMessageAt || chat.updatedAt || new Date().toISOString(),
      chat.lastReadMessageId
    );
  };

  const openDirectWithFriend = async (friend) => {
    const id = friend?.user?.id;
    const pending = creating.current;
    if (!accessToken || !id || pending.has(id)) return;
    pending.add(id);
    try {
      const data = await chatsApi.createDirect(accessToken, friend.user.id);
      const chatId = data.chatId;
      const nextChat =
        chats.find((c) => String(c._id) === String(chatId)) ||
        (await chatsApi.list(accessToken)).chats.find(
          (c) => String(c._id) === String(chatId)
        );
      if (nextChat && windows.current) {
        setChats((prev) => {
          const exists = prev.some((c) => String(c._id) === String(nextChat._id));
          return exists ? prev : [nextChat, ...prev];
        });
        openChat(nextChat);
      }
    } catch {
      // The friend can be selected again after a failed request.
    } finally {
      pending.delete(id);
    }
  };

  if (!user || !accessToken) return null;

  // A narrow viewport displays one room at a time without changing desktop window state.
  const compactChat = openChats.find((chat) => chat.chatId === compactId && !chat.isMinimized)
    || openChats.findLast((chat) => !chat.isMinimized);

  function toggleWindow(chatId, isMinimized) {
    focusRequest.current = { id: chatId };
    setCompactId(isMinimized ? chatId : "");
    setOpenChats((prev) => prev.map((chat) =>
      chat.chatId === chatId ? { ...chat, isMinimized: !isMinimized } : chat
    ));
  }

  function closeWindow(chatId) {
    focusRequest.current = { id: null };
    setOpenChats((prev) => prev.filter((chat) => chat.chatId !== chatId));
  }

  function listRow(id, title, avatar, online, unread, onClick) {
    return (
      <button
        key={id}
        type="button"
        className="list-group-item list-group-item-action d-flex align-items-center gap-2 px-2 text-break"
        onClick={onClick}
      >
        <span className="position-relative flex-shrink-0">
          <MessageAvatar src={avatar} name={title} size={32} />
          {online && (
            <span className="position-absolute bottom-0 end-0 p-1 rounded-circle bg-success border border-light">
              <span className="visually-hidden">Online</span>
            </span>
          )}
        </span>
        <span className="flex-grow-1">{title}</span>
        {unread && (
          <span className="badge rounded-pill text-bg-dark">Unread</span>
        )}
      </button>
    );
  }

  return (
    <aside aria-label="Floating chat" className="fixed-bottom vh-100 p-2 pe-none d-flex flex-row-reverse align-items-end gap-2">
      {layout.showLauncher && (
        <button
          ref={launcher}
          type="button"
          className="btn btn-light p-3 rounded-circle border position-relative pe-auto"
          aria-label="Open chats"
          aria-expanded={panelOpen}
          aria-controls={panelOpen ? "floating-chat-panel" : undefined}
          onClick={() => setPanelOpen((value) => !value)}
        >
          <img src={darkMessageIcon} alt="" width="20" height="20" />
          {unreadChatsCount > 0 && (
            <span className="position-absolute top-0 end-0 badge rounded-pill text-bg-dark">
              {unreadChatsCount}<span className="visually-hidden"> unread chats</span>
            </span>
          )}
        </button>
      )}

      {panelOpen && layout.showLauncher && (
        <section
          ref={panel}
          id="floating-chat-panel"
          aria-label="Chat picker"
          className="col-3 h-75 pe-auto d-flex flex-column bg-body border shadow rounded-3 p-2 gap-2"
        >
          <header className="d-flex justify-content-between align-items-center">
            <h2 className="h6 mb-0">Chats</h2>
            <button type="button" className="btn-close" aria-label="Close chat picker" onClick={() => {
              setPanelOpen(false);
              launcher.current?.focus();
            }} />
          </header>
          <input
            autoFocus
            type="search"
            className="form-control form-control-sm"
            aria-label="Search chats and friends"
            placeholder="Search..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="overflow-y-auto">
            <h3 className="h6 small text-body-secondary">Recent chats</h3>
            <div className="list-group">
              {!filteredChats.length && <p className="small text-body-secondary">No results</p>}
              {filteredChats.map((chat) => {
                const peer = chat.type === "direct" ? chat.otherUser : null;
                return listRow(
                  chat._id,
                  chat.displayName || "Chat",
                  resolveAvatarUrl(peer ? peer.avatarUrl : chat.avatarUrl),
                  peer?.isOnline,
                  isChatUnread(chat, user?.id),
                  () => openChat(chat)
                );
              })}
            </div>
            <h3 className="h6 small text-body-secondary mt-3">Friends</h3>
            <div className="list-group">
              {!filteredFriends.length && <p className="small text-body-secondary">No results</p>}
              {filteredFriends.map((friend) => listRow(
                friend.user?.id,
                friend.user?.username || friend.user?.email || "Friend",
                resolveAvatarUrl(friend.user?.avatarUrl),
                friend.user?.isOnline,
                false,
                () => {
                  setPanelOpen(false);
                  launcher.current?.focus();
                  openDirectWithFriend(friend);
                }
              ))}
            </div>
          </div>
        </section>
      )}

      <div
        ref={windows}
        className={`col-1 flex-grow-1 h-100 d-flex flex-row-reverse align-items-end gap-2 ${layout.compact ? "flex-wrap align-content-end" : ""}`}
      >
        {openChats.map((windowChat) => {
          const chat = chats.find((item) => String(item._id) === windowChat.chatId);
          const restriction = chat?.blockStatus?.blockedByMe || chat?.blockStatus?.blockedByOther
            ? "Messaging is blocked in this chat."
            : chat?.requestStatus === "pending_outgoing" || chat?.requestStatus === "declined_outgoing"
              ? "You can send more messages after your request is accepted."
              : "";
          const minimized = windowChat.isMinimized || (layout.compact && windowChat !== compactChat);
          return (
            <MiniChatWindow
              key={windowChat.chatId}
              {...windowChat}
              restriction={restriction}
              accessToken={accessToken}
              user={user}
              compact={layout.compact}
              isMinimized={minimized}
              onMinimize={() => toggleWindow(windowChat.chatId, minimized)}
              onClose={() => closeWindow(windowChat.chatId)}
            />
          );
        })}
      </div>
    </aside>
  );
}
