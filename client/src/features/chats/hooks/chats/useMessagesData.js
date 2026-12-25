import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { messagesApi } from "../../api/messages.api";
import { loadChatSettings } from "../../utils/chatSettings";

export default function useMessagesData({
  accessToken,
  selectedChatId,
  user,
  isBlocked,
  replyingTo,
  setReplyingTo,
  setErr,
  pendingImageQueueRef,
  pendingImageUrlsRef,
  pendingTextQueueRef,
  text,
  setText,
  setShowMentions,
  setMentionQuery,
}) {
  const [messages, setMessages] = useState([]);
  const [historyPage, setHistoryPage] = useState(null);
  const messageLoad = useRef(0);
  const pendingPage = useRef(null);
  const sendScope = useRef(0);
  useLayoutEffect(() => {
    const urls = pendingImageUrlsRef.current;
    return () => {
      sendScope.current += 1;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      pendingImageQueueRef.current = [];
      pendingTextQueueRef.current = [];
    };
  }, [selectedChatId, pendingImageQueueRef, pendingImageUrlsRef, pendingTextQueueRef]);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const loadMessages = useCallback(
    async (chatId) => {
      const version = ++messageLoad.current;
      pendingPage.current = null;
      setIsLoadingOlder(false);
      const data = await messagesApi.list(accessToken, chatId);
      if (version !== messageLoad.current) return;
      const clearedAt = loadChatSettings(chatId)?.clearedAt;
      const filtered = clearedAt
        ? data.messages.filter((m) => {
            const ts = new Date(m.createdAt || m.sentAt || m.updatedAt).getTime();
            return Number.isNaN(ts) ? true : ts > clearedAt;
          })
        : data.messages;
      setMessages([...filtered].reverse());
      setHistoryPage({ chatId: String(chatId), cursor: data.nextCursor || null });
    },
    [accessToken, loadChatSettings]
  );

  const loadOlder = useCallback(async () => {
    if (historyPage?.chatId !== String(selectedChatId) || !historyPage.cursor || pendingPage.current) return;
    const version = messageLoad.current;
    const request = {};
    pendingPage.current = request;
    setIsLoadingOlder(true);
    try {
      const data = await messagesApi.list(accessToken, selectedChatId, historyPage.cursor);
      if (version !== messageLoad.current) return;
      const clearedAt = loadChatSettings(selectedChatId)?.clearedAt;
      const batch = [...data.messages].reverse().filter((message) => {
        if (!clearedAt) return true;
        const timestamp = new Date(message.createdAt || message.sentAt || message.updatedAt).getTime();
        return Number.isNaN(timestamp) || timestamp > clearedAt;
      });
      setMessages((prev) => {
        const existing = new Set(prev.map((message) => String(message.id || message._id)));
        return [...batch.filter((message) => !existing.has(String(message.id || message._id))), ...prev];
      });
      setHistoryPage({ chatId: String(selectedChatId), cursor: data.nextCursor || null });
    } finally {
      if (pendingPage.current === request) {
        pendingPage.current = null;
        setIsLoadingOlder(false);
      }
    }
  }, [accessToken, historyPage, selectedChatId]);

  const send = useCallback(
    async (e) => {
      e.preventDefault();
      if (!selectedChatId) return;
      if (isBlocked) return;
      if (!text.trim()) return;

      const outgoingText = text.trim();
      setErr("");
      setText("");
      const scope = sendScope.current;
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      pendingTextQueueRef?.current?.push(tempId);
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          chatId: selectedChatId,
          sender: { id: user?.id, username: user?.username },
          type: "text",
          text: outgoingText,
          createdAt: new Date().toISOString(),
          pending: true,
        },
      ]);
      try {
        await messagesApi.send(
          accessToken,
          selectedChatId,
          outgoingText,
          replyingTo?.id
        );
        if (scope !== sendScope.current) return;
        setReplyingTo(null);
        setShowMentions(false);
        setMentionQuery("");
      } catch (e) {
        if (scope !== sendScope.current) return;
        setText((current) => current || text);
        if (pendingTextQueueRef?.current) {
          pendingTextQueueRef.current = pendingTextQueueRef.current.filter(
            (id) => id !== tempId
          );
        }
        setMessages((prev) =>
          prev.filter((m) => String(m.id || m._id) !== String(tempId))
        );
        return e.message || "Unable to send. Try again.";
      }
    },
    [
      accessToken,
      isBlocked,
      pendingTextQueueRef,
      replyingTo?.id,
      selectedChatId,
      setErr,
      setMentionQuery,
      setReplyingTo,
      setShowMentions,
      setText,
      text,
      user?.id,
      user?.username,
      setMessages,
    ]
  );

  const sendQuick = useCallback(
    async (value) => {
      if (!selectedChatId) return;
      if (isBlocked) return;
      const clean = String(value || "").trim();
      if (!clean) return;
      setErr("");
      setText("");
      const scope = sendScope.current;
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      pendingTextQueueRef?.current?.push(tempId);
      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          chatId: selectedChatId,
          sender: { id: user?.id, username: user?.username },
          type: "text",
          text: clean,
          createdAt: new Date().toISOString(),
          pending: true,
        },
      ]);
      try {
        await messagesApi.send(
          accessToken,
          selectedChatId,
          clean,
          replyingTo?.id
        );
        if (scope !== sendScope.current) return;
        setReplyingTo(null);
        setShowMentions(false);
        setMentionQuery("");
      } catch (e) {
        if (scope !== sendScope.current) return;
        if (pendingTextQueueRef?.current) {
          pendingTextQueueRef.current = pendingTextQueueRef.current.filter(
            (id) => id !== tempId
          );
        }
        setMessages((prev) =>
          prev.filter((m) => String(m.id || m._id) !== String(tempId))
        );
        return e.message || "Unable to send. Try again.";
      }
    },
    [
      accessToken,
      isBlocked,
      pendingTextQueueRef,
      replyingTo?.id,
      selectedChatId,
      setErr,
      setMentionQuery,
      setReplyingTo,
      setShowMentions,
      setMessages,
      user?.id,
      user?.username,
    ]
  );

  const sendImage = useCallback(
    async (file) => {
      if (!selectedChatId || !file) return;
      if (isBlocked) return;
      setErr("");
      const scope = sendScope.current;
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const previewUrl = URL.createObjectURL(file);
      const isImage = file.type?.startsWith("image/");
      const isVideo = file.type?.startsWith("video/");
      const attachmentType = isImage ? "image" : isVideo ? "video" : "file";
      pendingImageQueueRef.current.push(tempId);
      pendingImageUrlsRef.current.set(tempId, previewUrl);

      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          chatId: selectedChatId,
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
        if (isImage) {
          await messagesApi.sendImage(
            accessToken,
            selectedChatId,
            file,
            replyingTo?.id
          );
        } else {
          await messagesApi.sendFile(
            accessToken,
            selectedChatId,
            file,
            replyingTo?.id
          );
        }
        if (scope !== sendScope.current) return;
        setReplyingTo(null);
      } catch (e) {
        if (scope !== sendScope.current) return;
        pendingImageQueueRef.current = pendingImageQueueRef.current.filter(
          (id) => id !== tempId
        );
        const tempUrl = pendingImageUrlsRef.current.get(tempId);
        if (tempUrl) {
          URL.revokeObjectURL(tempUrl);
          pendingImageUrlsRef.current.delete(tempId);
        }
        setMessages((prev) =>
          prev.filter((m) => String(m.id || m._id) !== String(tempId))
        );
        return e.message || "Unable to send. Try again.";
      }
    },
    [
      accessToken,
      isBlocked,
      pendingImageQueueRef,
      pendingImageUrlsRef,
      replyingTo?.id,
      selectedChatId,
      setErr,
      setReplyingTo,
      user?.id,
      user?.username,
    ]
  );

  const sendVoice = useCallback(
    async (file) => {
      if (!selectedChatId || !file) return;
      if (isBlocked) return;
      setErr("");
      const scope = sendScope.current;
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const previewUrl = URL.createObjectURL(file);
      pendingImageQueueRef.current.push(tempId);
      pendingImageUrlsRef.current.set(tempId, previewUrl);

      setMessages((prev) => [
        ...prev,
        {
          id: tempId,
          chatId: selectedChatId,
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
        await messagesApi.sendVoice(
          accessToken,
          selectedChatId,
          file,
          replyingTo?.id
        );
        if (scope !== sendScope.current) return;
        setReplyingTo(null);
      } catch (e) {
        if (scope !== sendScope.current) return;
        pendingImageQueueRef.current = pendingImageQueueRef.current.filter(
          (id) => id !== tempId
        );
        const tempUrl = pendingImageUrlsRef.current.get(tempId);
        if (tempUrl) {
          URL.revokeObjectURL(tempUrl);
          pendingImageUrlsRef.current.delete(tempId);
        }
        setMessages((prev) =>
          prev.filter((m) => String(m.id || m._id) !== String(tempId))
        );
        return e.message || "Unable to send. Try again.";
      }
    },
    [
      accessToken,
      isBlocked,
      pendingImageQueueRef,
      pendingImageUrlsRef,
      replyingTo?.id,
      selectedChatId,
      setErr,
      setReplyingTo,
      user?.id,
      user?.username,
    ]
  );

  return {
    messages,
    setMessages,
    loadMessages,
    loadOlder,
    hasMore: historyPage?.chatId === String(selectedChatId) && Boolean(historyPage.cursor),
    isLoadingOlder,
    send,
    sendQuick,
    sendImage,
    sendVoice,
  };
}
