import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { chatsApi } from "../../api/chats.api";
import {
  loadChatSettings,
  saveChatSettings,
} from "../../utils/chatSettings";

export default function useChatSettingsPanel({
  accessToken,
  selectedChatId,
  refreshChatSettings,
  loadChats,
  setErr,
}) {
  const [stored, setStored] = useState(null);
  const chatSettings = useMemo(() => stored?.id === selectedChatId ? stored.settings : loadChatSettings(selectedChatId), [stored, selectedChatId]);
  const pendingMute = useRef(new Set());
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const activeChat = useRef(selectedChatId);
  useLayoutEffect(() => {
    activeChat.current = selectedChatId;
    return () => { activeChat.current = null; };
  }, [selectedChatId]);
  const [openSection, setOpenSection] = useState("personalization");

  const updateChatSettings = useCallback(
    (patch) => {
      if (!selectedChatId) return;
      const next = { ...chatSettings, ...patch };
      setStored({ id: selectedChatId, settings: next });
      saveChatSettings(selectedChatId, next);
    },
    [chatSettings, selectedChatId]
  );

  const setChatMute = useCallback(
    async (chatId, durationMs) => {
      if (!chatId || pendingMute.current.has(chatId)) return;
      pendingMute.current.add(chatId);
      setPendingIds(new Set(pendingMute.current));
      const nextUntil = durationMs ? Date.now() + durationMs : null;
      const current = loadChatSettings(chatId);
      const nextSettings = { ...current, muteUntil: nextUntil };
      saveChatSettings(chatId, nextSettings);
      if (String(selectedChatId) === String(chatId)) {
        setStored({ id: chatId, settings: nextSettings });
      }
      try {
        await chatsApi.updateSettings(accessToken, chatId, {
          isMuted: Boolean(nextUntil),
        });
        await loadChats();
        await refreshChatSettings();
      } catch (e) {
        const restored = { ...loadChatSettings(chatId), muteUntil: current.muteUntil };
        saveChatSettings(chatId, restored);
        setStored((prev) => prev?.id === chatId ? { id: chatId, settings: restored } : prev);
        if (activeChat.current === chatId) setErr(e.message);
      } finally {
        pendingMute.current.delete(chatId);
        setPendingIds(new Set(pendingMute.current));
      }
    },
    [accessToken, loadChats, refreshChatSettings, selectedChatId, setErr]
  );

  useEffect(() => {
    if (!selectedChatId) return;
    if (chatSettings.muteUntil && chatSettings.muteUntil <= Date.now()) {
      setChatMute(selectedChatId, null);
    }
  }, [chatSettings.muteUntil, selectedChatId, setChatMute]);

  return {
    chatSettings,
    mutePending: pendingIds.has(selectedChatId),
    openSection,
    setOpenSection,
    updateChatSettings,
    setChatMute,
  };
}
