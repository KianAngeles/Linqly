import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../../store/AuthContext";
import { useCall } from "../../calls/store/CallContext.jsx";
import { socket } from "../../../shared/realtime/socket.js";
import useChatSocketEvents from "../hooks/chats/useChatSocketEvents";
import { chatsApi } from "../api/chats.api";
import { messagesApi } from "../api/messages.api";
import { messageRequestsApi } from "../api/messageRequests.api";
import { usersApi } from "../../../api/users.api";
import { friendsApi } from "../../../api/friends.api";
import { API_BASE } from "../../../shared/api/http.js";
import useChatsData from "../hooks/chats/useChatsData";
import useMessagesData from "../hooks/chats/useMessagesData";
import useGroupManagement from "../hooks/chats/useGroupManagement";
import useChatSettingsPanel from "../hooks/chats/useChatSettingsPanel";
import useSharedAttachments from "../hooks/chats/useSharedAttachments";
import useMentionsAndEmoji from "../hooks/chats/useMentionsAndEmoji";
import useMessageTimeline from "../hooks/chats/useMessageTimeline";
import useFindInChat from "../hooks/chats/useFindInChat";
import { formatFileSize, formatTimeLabel, formatRelativeTime } from "../utils/chats/formatting";
import { REACTION_EMOJIS, getMessageTimestamp, renderMessageText } from "../utils/chats/messages";
import { getDirectPeer, getDisplayName, getUserId, getUserName } from "../utils/chats/users";
import { resolveAttachmentUrl } from "../utils/chats/urls";
import useReadReceipts, { resolveSeenByMessage } from "../hooks/chats/useReadReceipts";
import { GROUP_CALLS_ENABLED } from "../../../shared/constants/featureFlags.js";

import ChatsSidebar, { DeleteChatDialog } from "../components/chats/ChatsSidebar";
import ChatRoom from "../components/chats/ChatRoom";
import MessageComposer from "../components/chats/MessageComposer";
import ChatNotice from "../components/chats/ChatNotice";
import ReplyPreviewBar from "../components/chats/ReplyPreviewBar";
import ChatHeader from "../components/chats/room/ChatHeader";
import GroupAddMembersPanel from "../components/chats/room/GroupAddMembersPanel";
import GroupSettingsPanel from "../components/chats/room/GroupSettingsPanel";
import TimelineDialog from "../components/chats/room/TimelineDialog";
import MessageItem from "../components/chats/room/MessageItem";
import MessageList, { EmptyTimeline, MessageAvatar, MessageEntry } from "../components/chats/room/MessageList";
import MessageReactions, { ReactionDetails } from "../components/chats/room/MessageReactions";
import AccordionSection from "../components/AccordionSection";
import FindMessageOverlay from "../components/chats/room/FindMessageOverlay";
import SharedOverlay, { SharedTabs } from "../components/chats/room/SharedOverlay";
import GroupNameModal from "../components/chats/room/GroupNameModal";
import NicknamesModal from "../components/chats/room/NicknamesModal";
import GroupCallHeaderBanner from "../../calls/components/GroupCallHeaderBanner.jsx";
import EmojiPicker, { Theme } from "emoji-picker-react";
import { SettingsDialog, SettingsMenu } from "../components/chats/room/SettingsControls";
import { useDarkMode } from "../../../shared/ui/theme.js";


const CHAT_TWO_COLUMN_BREAKPOINT = 992;
const CHAT_SINGLE_COLUMN_BREAKPOINT = 810;
const CHAT_NOTICE_AUTO_HIDE_MS = 5000;
const INDEFINITE_MUTE_MS = 1000 * 60 * 60 * 24 * 365 * 10;
const MUTE_DURATION_OPTIONS = [
  { key: "5m", label: "5 mins", ms: 5 * 60 * 1000 },
  { key: "15m", label: "15 mins", ms: 15 * 60 * 1000 },
  { key: "30m", label: "30 mins", ms: 30 * 60 * 1000 },
  { key: "1h", label: "1 hour", ms: 60 * 60 * 1000 },
  { key: "4h", label: "4 hours", ms: 4 * 60 * 60 * 1000 },
  { key: "forever", label: "Until turned off", ms: INDEFINITE_MUTE_MS },
];

export default function ChatsPanel() {
  const { accessToken, user, refreshChatSettings } = useAuth();
  const { startCall, startGroupCall, joinGroupCall, isInCall } = useCall();
  const navigate = useNavigate();
  const location = useLocation();
  const { chatId: routeChatId } = useParams();

  // State
  const [selection, setSelectedChatId] = useState("");
  const [replyingTo, setReplyingTo] = useState(null);

  const [routeLoad, setRouteLoad] = useState(null);
  const [messageLoad, setMessageLoad] = useState(null);
  const [historyError, setHistoryError] = useState(null);
  const routeReady = routeLoad?.key === location.key;
  const loadingChats = !routeReady;
  const sidebarColumn = useRef(null);
  const roomHeading = useRef(null);
  const focusChatList = useRef(false);
  const focusRoom = useRef(false);
  const pendingFindJump = useRef(null);
  const messageLoadQueue = useRef(Promise.resolve());
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [err, setErr] = useState("");
  const [messageRequests, setMessageRequests] = useState([]);
  const [showChatSettingsPanel, setShowChatSettingsPanel] = useState(true);
  const [isCompactTwoColumn, setIsCompactTwoColumn] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < CHAT_TWO_COLUMN_BREAKPOINT;
  });
  const [isSingleColumn, setIsSingleColumn] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < CHAT_SINGLE_COLUMN_BREAKPOINT;
  });
  const [mobileSettingsKey, setMobileSettingsKey] = useState(null);
  const [requestActionBusy, setRequestActionBusy] = useState(false);
  const [friends, setFriends] = useState([]);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState(new Set());
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [showGroupNameModal, setShowGroupNameModal] = useState(false);
  const [showNicknamesModal, setShowNicknamesModal] = useState(false);
  const [removeMemberTarget, setRemoveMemberTarget] = useState(null);
  const [reactionModal, setReactionModal] = useState(null);
  const [unsendModal, setUnsendModal] = useState(null);
  const [leaveGroupModalOpen, setLeaveGroupModalOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [deleteChatTarget, setDeleteChatTarget] = useState(null);
  const [deleteChatBusy, setDeleteChatBusy] = useState(false);
  const [mediaViewer, setMediaViewer] = useState(null);
  const [showFindMessage, setShowFindMessage] = useState(false);
  const overlayTrigger = useRef(null);
  const dark = useDarkMode();
  const [callDebug, setCallDebug] = useState("");
  const [ongoingGroupCallState, setOngoingGroupCallState] = useState(null);
  const [emptyDirectPeerProfile, setEmptyDirectPeerProfile] = useState(null);
  const [showEmojiModal, setShowEmojiModal] = useState(false);
  const [defaultSendEmoji, setDefaultSendEmoji] = useState("ðŸ‘");
  const groupPhotoInputRef = useRef(null);
  const [cropPhoto, setCropPhoto] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const cropCanvasRef = useRef(null);
  const cropImageRef = useRef(null);
  const cropDragRef = useRef({ x: 0, y: 0, dragging: false });

  useEffect(() => {
    if (!err) return undefined;
    const timer = window.setTimeout(() => {
      setErr("");
    }, CHAT_NOTICE_AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [err]);

  useEffect(() => {
    if (!callDebug) return undefined;
    const timer = window.setTimeout(() => {
      setCallDebug("");
    }, CHAT_NOTICE_AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [callDebug]);

  useEffect(() => {
    const onDebug = (evt) => {
      if (!evt?.detail) return;
      setCallDebug(evt.detail);
    };
    window.addEventListener("call:debug", onDebug);
    return () => window.removeEventListener("call:debug", onDebug);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleResize = () => {
      setIsCompactTwoColumn(window.innerWidth < CHAT_TWO_COLUMN_BREAKPOINT);
      setIsSingleColumn(window.innerWidth < CHAT_SINGLE_COLUMN_BREAKPOINT);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (isCompactTwoColumn) {
      setShowChatSettingsPanel(false);
    }
  }, [isCompactTwoColumn]);

  const redrawCrop = useEffectEvent(drawCropPreview);
  useEffect(() => {
    if (!cropPhoto?.url) return;
    const img = new Image();
    img.onload = () => {
      cropImageRef.current = img;
      setCropOffset({ x: 0, y: 0 });
      setCropZoom(1);
      redrawCrop();
    };
    img.src = cropPhoto.url;
    return () => {
      img.onload = null;
      URL.revokeObjectURL(cropPhoto.url);
      if (cropImageRef.current === img) cropImageRef.current = null;
    };
  }, [cropPhoto]);

  useEffect(() => {
    redrawCrop();
  }, [cropZoom, cropOffset]);

  const [reactOpenFor, setReactOpenFor] = useState(null);
  const [moreOpenFor, setMoreOpenFor] = useState(null);
  const [hiddenMessageIds, setHiddenMessageIds] = useState(new Set());
  const pendingImageQueueRef = useRef([]);
  const pendingImageUrlsRef = useRef(new Map());
  const pendingTextQueueRef = useRef([]);
  const [typingByChat, setTypingByChat] = useState({});
  const [isAtBottom, setIsAtBottom] = useState(true);
  const typingActiveRef = useRef(false);
  const typingTimeoutRef = useRef(null);
  const typingTimersRef = useRef(new Map());
  const prevChatIdRef = useRef("");

  const navigateDefaultChat = useCallback((to, options) => {
    if (!isSingleColumn) navigate(to, options);
  }, [isSingleColumn, navigate]);

  const { chats, setChats, loadChats, togglePin, deleteChat, markChatRead } =
    useChatsData({
      accessToken,
      routeChatId,
      selectedChatId: routeChatId || selection,
      setSelectedChatId,
      navigate: navigateDefaultChat,
      keepSelectedWhenMissing: Boolean(routeChatId),
      userId: user?.id,
    });

  const resolvedId = routeReady && !routeLoad.error && routeChatId === selection ? selection : "";
  const selectedChat = resolvedId ? chats.find((chat) => String(chat._id) === resolvedId) : null;
  const selectedIncomingRequest = resolvedId
    ? messageRequests.find((request) => String(request.chatId || "") === resolvedId)
    : null;
  const selectedChatId = selectedChat || selectedIncomingRequest ? resolvedId : "";
  useEffect(() => {
    const nextEmoji = String(selectedChat?.defaultSendEmoji || "").trim() || "👍";
    setDefaultSendEmoji(nextEmoji);
  }, [selectedChatId, selectedChat?.defaultSendEmoji]);
  const isIncomingRequestThread = Boolean(selectedIncomingRequest);
  const selectedRequestStatus = String(selectedChat?.requestStatus || "accepted");
  const isPendingOutgoingRequest = selectedRequestStatus === "pending_outgoing";
  const isDeclinedOutgoingRequest = selectedRequestStatus === "declined_outgoing";
  const isRequestLockedThread =
    isIncomingRequestThread || isPendingOutgoingRequest || isDeclinedOutgoingRequest;
  const isHistoryOnlyChat = Boolean(selectedChat?.historyOnly);
  const {
    chatSettings,
    mutePending,
    openSection,
    setOpenSection,
    updateChatSettings,
    setChatMute,
  } = useChatSettingsPanel({
    accessToken,
    selectedChatId,
    refreshChatSettings,
    loadChats,
    setErr,
  });
  const {
    groupSettings,
    setGroupSettings,
    settingsBusy, settingsError, clearSettingsError, groupError, retryGroup,
    runSettingsAction, updateGroup, addMemberToGroup, updateMember,
  } = useGroupManagement({
    accessToken, selectedChatId, selectedChatType: selectedChat?.type, loadChats,
  });
  const {
    attachmentsData,
    showSharedPanel,
    setShowSharedPanel,
    openSharedPanel,
    sharedMediaGroups,
    sharedFileGroups,
    sharedLinkGroups,
  } = useSharedAttachments({
    accessToken,
    selectedChatId,
    setShowFindMessage,
  });
  const isHangoutChat = selectedChat?.type === "hangout";
  const isGroupChat = selectedChat?.type === "group" || isHangoutChat;
  const directPeer = useMemo(
    () => getDirectPeer(selectedChat, user?.id) || selectedChat?.otherUser || null,
    [selectedChat, user?.id]
  );
  const directPeerId = getUserId(directPeer);
  const isDirectChat = !!selectedChat && !isGroupChat && !!directPeerId;
  const isGroupAdmin = useMemo(() => {
    if (!groupSettings || !user?.id) return false;
    if (String(groupSettings.creator?.id) === String(user.id)) return true;
    return (groupSettings.admins || []).some(
      (a) => String(a.id) === String(user.id)
    );
  }, [groupSettings, user?.id]);
  const selectedOngoingGroupCall = useMemo(() => {
    if (!GROUP_CALLS_ENABLED || !isGroupChat) return null;
    if (ongoingGroupCallState?.callId) return ongoingGroupCallState;
    if (!selectedChat?.ongoingCall?.callId) return null;
    return {
      ...selectedChat.ongoingCall,
      participants: [],
      joinedUserIds: selectedChat.ongoingCall.participantUserIds || [],
      currentUserId: String(user?.id || ""),
    };
  }, [isGroupChat, ongoingGroupCallState, selectedChat?.ongoingCall, user?.id]);
  const blockStatus = selectedChat?.blockStatus || null;
  const blockedByMe = Boolean(isDirectChat && blockStatus?.blockedByMe);
  const blockedByOther = Boolean(isDirectChat && blockStatus?.blockedByOther);
  const isBlocked = Boolean(blockedByMe || blockedByOther);
  const composerDisabled = isBlocked || isRequestLockedThread || isHistoryOnlyChat;
  const {
    text,
    setText,
    showMentions,
    setShowMentions,
    setMentionQuery,
    mentionCandidates,
    onChangeText,
    insertMention,
  } = useMentionsAndEmoji({
    selectedChatMembers: selectedChat?.members,
  });
  const {
    messages,
    setMessages,
    loadMessages,
    loadOlder,
    hasMore,
    isLoadingOlder,
    send,
    sendQuick,
    sendImage,
    sendVoice,
  } = useMessagesData({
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
  });
  const isMuted = chatSettings.muteUntil ? chatSettings.muteUntil > Date.now() : Boolean(selectedChat?.settings?.isMuted);
  const nicknamesMap = useMemo(() => {
    if (groupSettings?.nicknames) return groupSettings.nicknames;
    if (selectedChat?.nicknames) return selectedChat.nicknames;
    return {};
  }, [groupSettings?.nicknames, selectedChat?.nicknames]);
  const memberDirectory = useMemo(() => {
    const map = new Map();
    (selectedChat?.members || []).forEach((m) => {
      map.set(String(m.id || m._id), m);
    });
    return map;
  }, [selectedChat?.members]);

  const messageLoadError = messageLoad?.key === location.key ? messageLoad.error : "";
  const mobileList = !routeChatId;
  const mobileSettings = !mobileList && Boolean(selectedChatId) && !messageLoadError && mobileSettingsKey === location.key;
  const displayedChatId = messageLoadError ? "" : selectedChatId;
  const showSidebarColumn = !isSingleColumn || mobileList;
  const showChatRoomColumn = isSingleColumn
    ? !mobileList && !mobileSettings
    : !isCompactTwoColumn || !displayedChatId || !showChatSettingsPanel;
  const showSettingsColumn = isSingleColumn
    ? mobileSettings
    : showChatSettingsPanel && (Boolean(displayedChatId) || (!isCompactTwoColumn && !routeChatId));
  const sidebarColClass = isSingleColumn ? "col-12" : isCompactTwoColumn ? "col-5" : "col-3";
  const roomColClass = isSingleColumn ? "col-12" : isCompactTwoColumn ? "col-7" : showSettingsColumn ? "col-6" : "col-9";
  const settingsColClass = isSingleColumn ? "col-12" : isCompactTwoColumn ? "col-7" : "col-3";
  const activeRoomId = isSingleColumn && mobileList ? "" : selectedChatId;
  const panelError = err || (routeReady && (!routeChatId || (isSingleColumn && mobileList)) ? routeLoad.error : "");

  function openChatView() {
    if (isSingleColumn) focusRoom.current = true;
    setMobileSettingsKey(null);
    if (isCompactTwoColumn) setShowChatSettingsPanel(false);
  }

  function toggleSettingsView() {
    if (isSingleColumn) {
      setMobileSettingsKey((key) => key === location.key ? null : location.key);
    } else {
      setShowChatSettingsPanel((visible) => !visible);
    }
  }

  function closeSettingsView() {
    setShowFindMessage(false);
    setShowSharedPanel("");
    setMobileSettingsKey(null);
    setShowChatSettingsPanel(false);
    focusRoom.current = true;
  }

  function handleBackToSidebar() {
    focusChatList.current = true;
    focusRoom.current = false;
    navigate("/app/chats", { state: { previousChatId: routeChatId } });
  }

  useEffect(() => {
    if (!isSingleColumn || !mobileList || !focusChatList.current) return;
    focusChatList.current = false;
    const target = sidebarColumn.current?.querySelector('[aria-current="true"]')
      || sidebarColumn.current?.querySelector('input[type="search"]');
    target?.focus();
  }, [isSingleColumn, mobileList]);

  useEffect(() => {
    if (showChatRoomColumn && selectedChatId && focusRoom.current) {
      focusRoom.current = false;
      roomHeading.current?.focus();
    }
  }, [selectedChatId, showChatRoomColumn]);
  useChatSocketEvents({
    accessToken,
    selectedChatId,
    selectedChatType: selectedChat?.type,
    userId: user?.id,
    chatSettingsClearedAt: chatSettings?.clearedAt,
    setChats,
    setGroupSettings,
    setMessages,
    loadChats,
    pendingImageQueueRef,
    pendingImageUrlsRef,
    pendingTextQueueRef,
  });

  useEffect(() => {
    if (!GROUP_CALLS_ENABLED || !accessToken || !selectedChatId || !isGroupChat) {
      setOngoingGroupCallState(null);
      return;
    }
    let cancelled = false;
    chatsApi
      .getOngoingCallState(accessToken, selectedChatId)
      .then((data) => {
        if (cancelled) return;
        const ongoing = data?.ongoingCall || null;
        if (!ongoing?.callId) {
          setOngoingGroupCallState(null);
          return;
        }
        setOngoingGroupCallState({
          ...ongoing,
          participants: [],
          joinedUserIds: ongoing.participantUserIds || [],
          currentUserId: String(user?.id || ""),
        });
      })
      .catch(() => {
        if (!cancelled) setOngoingGroupCallState(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, isGroupChat, selectedChatId, user?.id]);

  useEffect(() => {
    if (!GROUP_CALLS_ENABLED) return;
    const onStarted = (payload) => {
      if (String(payload?.chatId || "") !== String(selectedChatId || "")) return;
      setOngoingGroupCallState({
        callId: payload?.callId || "",
        callType: payload?.callType || "audio",
        startedByUserId: payload?.startedByUserId || "",
        startedByName: payload?.startedByName || "Unknown",
        startedAt: payload?.startedAt || new Date().toISOString(),
        participantCount: payload?.participantCount || 0,
        participants: payload?.participants || [],
        joinedUserIds: (payload?.participants || []).map((p) => String(p.userId || "")),
        currentUserId: String(user?.id || ""),
      });
    };
    const onUpdated = (payload) => onStarted(payload);
    const onEnded = (payload) => {
      if (String(payload?.chatId || "") !== String(selectedChatId || "")) return;
      setOngoingGroupCallState(null);
    };
    socket.on("group_call:started", onStarted);
    socket.on("group_call:updated", onUpdated);
    socket.on("group_call:ended", onEnded);
    return () => {
      socket.off("group_call:started", onStarted);
      socket.off("group_call:updated", onUpdated);
      socket.off("group_call:ended", onEnded);
    };
  }, [selectedChatId, user?.id]);

  useEffect(() => {
    const onReadUpdate = (payload) => {
      if (!payload?.chatId || !payload?.userId || !payload?.lastReadMessageId) return;
      if (String(payload.userId) === String(user?.id)) {
        const chatKey = String(payload.chatId);
        setChats((prev) =>
          prev.map((chat) =>
            String(chat._id) === chatKey
              ? {
                  ...chat,
                  lastReadMessageId: String(payload.lastReadMessageId),
                  lastReadAt: payload.readAt || null,
                }
              : chat
          )
        );
      }
    };

    const onTypingStart = (payload) => {
      if (!payload?.chatId || !payload?.user?.id) return;
      if (String(payload.chatId) !== String(selectedChatId)) return;
      if (String(payload.user.id) === String(user?.id)) return;
      setTypingByChat((prev) => {
        const chatKey = String(payload.chatId);
        const prevChat = prev[chatKey] || {};
        return {
          ...prev,
          [chatKey]: {
            ...prevChat,
            [String(payload.user.id)]: {
              user: payload.user,
              lastAt: Date.now(),
            },
          },
        };
      });
      const key = `${payload.chatId}:${payload.user.id}`;
      const existing = typingTimersRef.current.get(key);
      if (existing) clearTimeout(existing);
      typingTimersRef.current.set(
        key,
        setTimeout(() => {
          setTypingByChat((prev) => {
            const chatKey = String(payload.chatId);
            const prevChat = prev[chatKey] || {};
            const nextChat = { ...prevChat };
            delete nextChat[String(payload.user.id)];
            return { ...prev, [chatKey]: nextChat };
          });
          typingTimersRef.current.delete(key);
        }, 2200)
      );
    };

    const onTypingStop = (payload) => {
      if (!payload?.chatId || !payload?.user?.id) return;
      const chatKey = String(payload.chatId);
      const userKey = String(payload.user.id);
      setTypingByChat((prev) => {
        const prevChat = prev[chatKey] || {};
        if (!prevChat[userKey]) return prev;
        const nextChat = { ...prevChat };
        delete nextChat[userKey];
        return { ...prev, [chatKey]: nextChat };
      });
      const timerKey = `${chatKey}:${userKey}`;
      const existing = typingTimersRef.current.get(timerKey);
      if (existing) {
        clearTimeout(existing);
        typingTimersRef.current.delete(timerKey);
      }
    };

    socket.on("chat:readUpdate", onReadUpdate);
    socket.on("typing:start", onTypingStart);
    socket.on("typing:stop", onTypingStop);
    return () => {
      socket.off("chat:readUpdate", onReadUpdate);
      socket.off("typing:start", onTypingStart);
      socket.off("typing:stop", onTypingStop);
    };
  }, [selectedChatId, user?.id]);

  useEffect(() => {
    const handlePresence = ({ userId, isOnline }) => {
      if (!userId) return;
      setChats((prev) =>
        prev.map((c) => {
          if (c.type !== "direct" || !c.otherUser) return c;
          if (String(c.otherUser.id) !== String(userId)) return c;
          return {
            ...c,
            otherUser: { ...c.otherUser, isOnline: !!isOnline },
          };
        })
      );
    };
    socket.on("presence:update", handlePresence);
    return () => {
      socket.off("presence:update", handlePresence);
    };
  }, [setChats]);

  useEffect(() => {
    if (!accessToken || !selectedChatId || !isDirectChat) {
      setEmptyDirectPeerProfile(null);
      return;
    }

    const username = String(
      selectedChat?.otherUser?.username || directPeer?.username || ""
    )
      .replace(/^@+/, "")
      .trim();

    if (!username) {
      setEmptyDirectPeerProfile(null);
      return;
    }

    let cancelled = false;

    usersApi
      .getByUsername(accessToken, username)
      .then((data) => {
        if (cancelled) return;
        const userData = data?.user || null;
        if (!userData) {
          setEmptyDirectPeerProfile(null);
          return;
        }
        const relationship = String(data?.relationship || "none");
        setEmptyDirectPeerProfile({
          avatarUrl: userData.avatarUrl || "",
          displayName: userData.displayName || userData.username || username,
          username: userData.username || username,
          location: userData.location || null,
          locationPrivacy: userData?.privacy?.location || "",
          mutualFriendsCount: Number.isFinite(userData?.mutualFriendsCount)
            ? userData.mutualFriendsCount
            : 0,
          relationship,
          isFriend: relationship === "friends",
        });
      })
      .catch(() => {
        if (!cancelled) setEmptyDirectPeerProfile(null);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, selectedChatId, isDirectChat, selectedChat?.otherUser?.username, directPeer?.username]);


  function openMemberProfile(member) {
    const username = String(member?.username || "").replace(/^@+/, "").trim();
    if (username) navigate(`/app/profile/${encodeURIComponent(username)}`);
  }

  function closeOverlay() {
    setShowFindMessage(false);
    setShowSharedPanel("");
    const trigger = overlayTrigger.current;
    requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus(); });
  }

  const settingsActions = (
    <div className="d-flex flex-wrap justify-content-center align-items-center gap-1 mb-2">
      <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" title="Find message" onClick={(event) => {
        overlayTrigger.current = event.currentTarget;
        setShowFindMessage(true);
      }}>Search</button>
      {!isGroupChat && (
        <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => openMemberProfile(directPeer)}>Profile</button>
      )}
      <SettingsMenu label={isMuted ? "Unmute" : "Mute"} title="Notifications" disabled={mutePending}>
        <>
            {MUTE_DURATION_OPTIONS.map(({ key, ms, label }) => (
              <button key={key} type="button" className="dropdown-item" onClick={() => setChatMute(selectedChatId, ms)}>
                {label}
              </button>
            ))}
            {isMuted && (
              <button type="button" className="dropdown-item" onClick={() => setChatMute(selectedChatId, null)}>Unmute</button>
            )}
          </>
      </SettingsMenu>
    </div>
  );

  const isCreatorUser = Boolean(user?.id && String(groupSettings?.creator?.id) === String(user.id));
  const canEditName = isGroupChat && (!isHangoutChat || isGroupAdmin);
  const canLeave = !isHangoutChat || !isCreatorUser;

  function memberRow(member) {
    const isCreator = String(member.id) === String(groupSettings.creator?.id);
    const isAdmin = (groupSettings.admins || []).some((admin) => String(admin.id) === String(member.id));
    const canManage = isGroupAdmin && !isCreator && String(member.id) !== String(user?.id) && (!isAdmin || isCreatorUser);
    return (
      <div key={member.id} className="list-group-item px-1 d-flex align-items-center gap-1">
        <button
          type="button"
          className="focus-ring focus-ring-secondary btn btn-sm text-body text-start text-wrap text-break d-flex align-items-center gap-2 flex-grow-1 overflow-hidden px-1"
          disabled={!member.username?.trim()}
          onClick={() => openMemberProfile(member)}
        >
          <MessageAvatar src={resolveAvatarUrl(member.avatarUrl)} name={member.username} size={28} />
          <span className="overflow-hidden">
            <span className="d-block fw-semibold">{member.username || "Unknown"}</span>
            {isCreator && <span className="small text-body-secondary">Creator</span>}
            {!isCreator && isAdmin && <span className="small text-body-secondary">Admin</span>}
          </span>
        </button>
        {canManage && (
          <SettingsMenu label="…" title={`Manage ${member.username}`} disabled={settingsBusy}>
            <>
                {!isHangoutChat && (
                  <button type="button" className="dropdown-item" onClick={() => updateMember(member.id, isAdmin ? "removeAdmin" : "makeAdmin")}>
                    {isAdmin ? "Remove admin" : "Make admin"}
                  </button>
                )}
                <button type="button" className="dropdown-item text-danger" onClick={() => setRemoveMemberTarget(member)}>
                  Remove member
                </button>
              </>
          </SettingsMenu>
        )}
      </div>
    );
  }

  function section(id, title, children) {
    return (
      <AccordionSection title={title} isOpen={openSection === id} onToggle={() => setOpenSection(openSection === id ? "" : id)}>
        {children}
      </AccordionSection>
    );
  }

  const groupMembersSection = groupSettings && section("members", "Chat members", (
    <>
      {!isHangoutChat && isGroupAdmin && groupSettings.pendingJoinRequests?.length > 0 && (
        <div className="mb-2">
          <h3 className="h6">Join requests</h3>
          {groupSettings.pendingJoinRequests.map(({ user: applicant }) => (
            <div key={applicant.id} className="border-bottom py-2">
              <div className="d-flex align-items-center gap-2 text-break mb-1">
                <MessageAvatar src={resolveAvatarUrl(applicant.avatarUrl)} name={applicant.username} size={28} />
                {applicant.username}
              </div>
              <div className="d-flex flex-wrap gap-1">
                <button type="button" className="btn btn-sm btn-dark" disabled={settingsBusy} onClick={() => updateMember(applicant.id, "approveJoin")}>Approve</button>
                <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" disabled={settingsBusy} onClick={() => updateMember(applicant.id, "rejectJoin")}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="list-group">
        {(groupSettings.members || []).map(memberRow)}
        {!isHangoutChat && (
          <button type="button" className="list-group-item list-group-item-action text-wrap" disabled={settingsBusy} onClick={() => setShowAddMembers(true)}>
            Add members
          </button>
        )}
      </div>
    </>
  ));

  function savePrivacy(key, value) {
    if (!isGroupAdmin) return;
    updateGroup({ [key]: value }, () => {
      if (key !== "allowAnyoneCall") return;
      setChats((prev) => prev.map((chat) => String(chat._id) === selectedChatId
        ? { ...chat, allowAnyoneCall: value, messagingCaps: { ...chat.messagingCaps, calls: value || isGroupAdmin } }
        : chat));
    });
  }

  const settingsSections = (
    <>
      {section("personalization", "Personalization", (
        <div className="d-grid gap-1">
          {groupSettings && (
            <>
              <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-wrap" onClick={() => setShowGroupNameModal(true)} disabled={!canEditName || settingsBusy}>Change Group Name</button>
              <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-wrap" onClick={() => groupPhotoInputRef.current?.click()} disabled={!isGroupAdmin || settingsBusy}>Change Group Photo</button>
              <input ref={groupPhotoInputRef} type="file" accept="image/*" className="d-none" disabled={!isGroupAdmin || settingsBusy} onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) setCropPhoto({ file, url: URL.createObjectURL(file) });
                event.target.value = "";
              }} />
            </>
          )}
          <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" disabled={settingsBusy} onClick={() => setShowNicknamesModal(true)}>Edit nicknames</button>
          <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" disabled={settingsBusy} onClick={() => setShowEmojiModal(true)}>
            <span aria-hidden="true">{defaultSendEmoji} </span>Edit emoji
          </button>
        </div>
      ))}
      {isGroupChat && groupMembersSection}
      {section("privacy", "Privacy", (
        <div className="d-flex flex-column gap-2 small text-break">
          <label className="d-flex align-items-center gap-2">
            <input type="checkbox" role="switch" checked={chatSettings.readReceipts !== false} onChange={(event) => updateChatSettings({ readReceipts: event.target.checked })} />
            Read receipts
          </label>
          <label className="d-flex align-items-center gap-2">
            <input type="checkbox" role="switch" checked={chatSettings.typingIndicators !== false} onChange={(event) => updateChatSettings({ typingIndicators: event.target.checked })} />
            Typing indicators
          </label>
          {groupSettings && !isHangoutChat && (
            <>
              <label className="d-flex align-items-center gap-2">
                <input type="checkbox" role="switch" checked={groupSettings.requireAdminApproval === true} disabled={!isGroupAdmin || settingsBusy} onChange={(event) => savePrivacy("requireAdminApproval", event.target.checked)} />
                Request admin approval
              </label>
              <p className="text-body-secondary mb-0">Require an admin to approve all requests to join the group chat.</p>
            </>
          )}
          {GROUP_CALLS_ENABLED && isGroupChat && groupSettings && (
            <label className="d-flex align-items-center gap-2">
              <input type="checkbox" role="switch" checked={groupSettings.allowAnyoneCall !== false} disabled={!isGroupAdmin || settingsBusy} onChange={(event) => savePrivacy("allowAnyoneCall", event.target.checked)} />
              Allow anyone to call
            </label>
          )}
        </div>
      ))}
      {!isGroupChat && section("safety", "Safety (Danger zone)", (
        <button type="button" className="btn btn-sm btn-outline-danger w-100 text-wrap" disabled={!directPeerId || settingsBusy} onClick={() => setBlockModalOpen(true)}>
          {blockedByMe ? "Unblock user" : "Block user"}
        </button>
      ))}
      {section("shared", "Shared", (
        <SharedTabs active={showSharedPanel} onSelect={(kind) => {
          overlayTrigger.current = document.activeElement;
          openSharedPanel(kind);
        }} />
      ))}
    </>
  );

  const nicknameMembers = useMemo(() => {
    const source =
      groupSettings?.members ||
      selectedChat?.members ||
      selectedChat?.participants ||
      selectedChat?.users ||
      [];
    return source
      .map((m) => ({
        id: getUserId(m),
        username: getUserName(m),
        avatarUrl: m?.avatarUrl || "",
      }))
      .filter((m) => m.id);
  }, [groupSettings?.members, selectedChat]);

  function closeSettingsDialog() {
    clearSettingsError();
    setShowGroupNameModal(false);
    setShowNicknamesModal(false);
    setShowAddMembers(false);
    setShowEmojiModal(false);
    setRemoveMemberTarget(null);
    setCropPhoto(null);
    setBlockModalOpen(false);
    setLeaveGroupModalOpen(false);
  }

  const settingsDialogOpen = showNicknamesModal || showGroupNameModal || showAddMembers || showEmojiModal
    || Boolean(cropPhoto || removeMemberTarget) || blockModalOpen || leaveGroupModalOpen;
  const dialogProps = { busy: settingsBusy, error: settingsError, onClose: closeSettingsDialog };

  async function saveGroupName(name) {
    if (canEditName && await updateGroup({ name }, undefined, true)) closeSettingsDialog();
  }

  function saveNickname(memberId, value) {
    const nickname = String(value || "").trim();
    const apply = (chat) => {
      const nicknames = { ...chat.nicknames };
      if (nickname) nicknames[memberId] = nickname;
      else delete nicknames[memberId];
      return { ...chat, nicknames };
    };
    return runSettingsAction(
      () => chatsApi.updateGroup(accessToken, selectedChatId, { nicknameUserId: memberId, nickname }),
      () => {
        setChats((prev) => prev.map((chat) => String(chat._id) === selectedChatId ? apply(chat) : chat));
        setGroupSettings((prev) => prev && apply(prev));
      }
    );
  }

  async function saveEmoji({ emoji }) {
    if (!emoji) return;
    const saved = await updateGroup({ defaultSendEmoji: emoji }, () => {
      setDefaultSendEmoji(emoji);
      setChats((prev) => prev.map((chat) => String(chat._id) === selectedChatId ? { ...chat, defaultSendEmoji: emoji } : chat));
    });
    if (saved) closeSettingsDialog();
  }

  async function savePhoto() {
    const canvas = cropCanvasRef.current;
    if (!canvas || !cropImageRef.current || !isGroupAdmin) return;
    const saved = await runSettingsAction(async () => {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Unable to prepare the group photo.");
      return chatsApi.uploadGroupAvatar(accessToken, selectedChatId, new File([blob], "group-photo.png", { type: "image/png" }));
    }, ({ avatarUrl }) => {
      if (avatarUrl) setGroupSettings((prev) => prev && { ...prev, avatarUrl });
    }, true);
    if (saved) closeSettingsDialog();
  }

  function confirmDialog(title, message, label, action) {
    return (
      <SettingsDialog {...dialogProps} title={title}>
        <p className="mb-0 text-break">{message}</p>
        <div className="d-flex justify-content-end flex-wrap gap-2">
          <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={closeSettingsDialog}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={async () => {
            if (await action()) closeSettingsDialog();
          }}>{label}</button>
        </div>
      </SettingsDialog>
    );
  }

  function renderSettingsDialogs() {
    return (
    <>
      {showGroupNameModal && groupSettings && canEditName && (
        <GroupNameModal {...dialogProps} name={groupSettings.name} onSave={saveGroupName} />
      )}
      {showNicknamesModal && (
        <NicknamesModal {...dialogProps} nicknameMembers={nicknameMembers} nicknamesMap={nicknamesMap} onSaveNickname={saveNickname} resolveAvatarUrl={resolveAvatarUrl} clearError={clearSettingsError} />
      )}
      {showAddMembers && groupSettings && !isHangoutChat && (
        <SettingsDialog {...dialogProps} title="Add members">
          <GroupAddMembersPanel friends={friends} onAddMember={addMemberToGroup} onClose={closeSettingsDialog} existingMembers={groupSettings.members || []} resolveAvatarUrl={resolveAvatarUrl} />
        </SettingsDialog>
      )}
      {showEmojiModal && (
        <SettingsDialog {...dialogProps} title="Edit emoji">
          <div>Current emoji: {defaultSendEmoji}</div>
          <EmojiPicker onEmojiClick={saveEmoji} theme={dark ? Theme.DARK : Theme.LIGHT} previewConfig={{ showPreview: false }} height="min(45vh, 360px)" width="100%" />
        </SettingsDialog>
      )}
      {cropPhoto && isGroupAdmin && (
        <SettingsDialog {...dialogProps} title="Crop group photo">
          <canvas
            ref={cropCanvasRef}
            className="mw-100 rounded-3 mx-auto border"
            width={240}
            height={240}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              cropDragRef.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerMove={(event) => {
              if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
              const dx = event.clientX - cropDragRef.current.x;
              const dy = event.clientY - cropDragRef.current.y;
              cropDragRef.current = { x: event.clientX, y: event.clientY };
              setCropOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
            }}
          />
          <label className="small text-body-secondary">Zoom
            <input type="range" className="form-range" min="1" max="3" step="0.01" value={cropZoom} onChange={(event) => setCropZoom(Number(event.target.value))} />
          </label>
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={closeSettingsDialog}>Cancel</button>
            <button type="button" className="btn btn-dark" onClick={savePhoto}>Confirm</button>
          </div>
        </SettingsDialog>
      )}
      {removeMemberTarget && isGroupAdmin && confirmDialog(
        "Remove From Chat?", `Remove ${removeMemberTarget.username} from this chat? They will no longer be able to send or receive new messages.`,
        "Remove from chat", () => updateMember(removeMemberTarget.id, "removeMember")
      )}
      {blockModalOpen && directPeerId && confirmDialog(
        blockedByMe ? "Unblock user" : "Block user",
        blockedByMe ? `Unblock ${directPeerName} so they can message you again?` : `Block ${directPeerName} so they cannot message you?`,
        blockedByMe ? "Unblock" : "Block",
        () => runSettingsAction(() => blockedByMe ? friendsApi.unblock(accessToken, directPeerId) : friendsApi.block(accessToken, directPeerId), undefined, true)
      )}
      {leaveGroupModalOpen && canLeave && confirmDialog(
        "Leave chat", "Are you sure you want to leave?", "Leave",
        () => runSettingsAction(() => chatsApi.leaveGroup(accessToken, selectedChatId), () => {
          setMessages([]);
          setSelectedChatId("");
          navigate("/app/chats");
        }, true)
      )}
    </>
    );
  }

  const visibleMessages = messages.filter(
    (m) => String(m.chatId) === selectedChatId && !hiddenMessageIds.has(String(m.id || m._id))
  );
  const {
    findQuery,
    setFindQuery,
    findResults,
    highlightMatches,
  } = useFindInChat({ visibleMessages });

  // Effects
  useEffect(() => {
    setSelectedChatId(String(routeChatId || ""));
  }, [routeChatId]);

  useEffect(() => {
    if (!selectedChatId) return;
    const chat = chats.find((c) => String(c._id) === String(selectedChatId));
    if (!chat) return;
    const lastMessageAt = chat.lastMessageAt ? new Date(chat.lastMessageAt).getTime() : 0;
    const lastReadAt = chat.lastReadAt ? new Date(chat.lastReadAt).getTime() : 0;
    const lastSenderId = chat.lastMessageSenderId ? String(chat.lastMessageSenderId) : "";
    const isUnread =
      lastMessageAt > lastReadAt && (!user?.id || lastSenderId !== String(user.id));
    if (!isUnread) return;
    markChatRead(
      selectedChatId,
      chat.lastMessageAt || new Date().toISOString(),
      chat.lastReadMessageId
    );
  }, [chats, markChatRead, selectedChatId, user?.id]);

  useEffect(() => {
    setReplyingTo(null);
    setReactOpenFor(null);
    setMoreOpenFor(null);
    setReactionModal(null);
    setShowMentions(false);
    setMentionQuery("");
    setText("");
    setShowFindMessage(false);
    setShowSharedPanel("");
    setBlockModalOpen(false);
    setRemoveMemberTarget(null);
    setShowEmojiModal(false);
    setCropPhoto(null);
    setShowAddMembers(false);
    setShowGroupNameModal(false);
    setShowNicknamesModal(false);
    setUnsendModal(null);
    setLeaveGroupModalOpen(false);
    setMediaViewer(null);
    setFindQuery("");
  }, [
    selectedChatId,
    setMentionQuery,
    setText,
    setShowMentions,
    setFindQuery,
    setShowSharedPanel,
  ]);


  useEffect(() => {
    if (!accessToken) return;
    friendsApi
      .list(accessToken)
      .then((data) => setFriends(data.friends || []))
      .catch(() => {});
  }, [accessToken]);

  // Serialize initial room loads so an older response cannot replace a newer room.
  const loadRouteMessages = useEffectEvent(loadMessages);
  useEffect(() => {
    if (!accessToken || !activeRoomId) return;
    let active = true;
    socket.emit("chat:join", { chatId: activeRoomId });
    messageLoadQueue.current = messageLoadQueue.current.then(async () => {
      if (!active) return;
      try {
        await loadRouteMessages(activeRoomId);
        if (active) setMessageLoad({ key: location.key, error: "" });
      } catch (error) {
        if (active) setMessageLoad({ key: location.key, error: error.message || "Unable to load this conversation." });
      }
    });
    return () => { active = false; };
  }, [accessToken, activeRoomId, location.key]);

  const loadMessageRequests = useCallback(async () => {
    if (!accessToken) {
      setMessageRequests([]);
      return;
    }
    try {
      const data = await messageRequestsApi.list(accessToken, 30);
      setMessageRequests(Array.isArray(data?.requests) ? data.requests : []);
    } catch {
      setMessageRequests([]);
    }
  }, [accessToken]);

  const loadRouteData = useEffectEvent(async () => {
    await Promise.all([loadChats(), loadMessageRequests()]);
  });
  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    loadRouteData().then(
      () => { if (active) setRouteLoad({ key: location.key, error: "" }); },
      (error) => { if (active) setRouteLoad({ key: location.key, error: error.message }); }
    );
    return () => { active = false; };
  }, [accessToken, location.key]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const refreshRequests = () => {
      loadMessageRequests();
      loadChats().catch(() => {});
    };

    socket.on("message_request:new", refreshRequests);
    socket.on("message_request:accepted", refreshRequests);
    socket.on("message_request:declined", refreshRequests);
    socket.on("chat:activated", refreshRequests);

    return () => {
      socket.off("message_request:new", refreshRequests);
      socket.off("message_request:accepted", refreshRequests);
      socket.off("message_request:declined", refreshRequests);
      socket.off("chat:activated", refreshRequests);
    };
  }, [accessToken, loadChats, loadMessageRequests]);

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

      loadChats().catch(() => {});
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

      if (String(selectedChatId) !== refreshedChatId) {
        loadChats().catch(() => {});
        return;
      }

      socket.emit("chat:join", { chatId: refreshedChatId }, (reply) => {
        if (reply?.ok) {
          loadMessages(refreshedChatId).catch(() => {});
        }
        loadChats().catch(() => {});
      });
    };

    socket.on("chat:removed", handleChatRemoved);
    socket.on("notifications:refresh", handleNotificationRefresh);

    return () => {
      socket.off("chat:removed", handleChatRemoved);
      socket.off("notifications:refresh", handleNotificationRefresh);
    };
  }, [accessToken, loadChats, loadMessages, selectedChatId, setChats]);

  async function onSearch(e) {
    e.preventDefault();
    setErr("");
    try {
      const data = await usersApi.search(accessToken, query);
      setResults(data.users);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function startChatWith(userId) {
    setErr("");
    try {
      const data = await chatsApi.createDirect(accessToken, userId);
      await loadChats();
      const nextId = String(data.chatId);
      setSelectedChatId(nextId);
      navigate(`/app/chats/${nextId}`);
      openChatView();
      setResults([]);
      setQuery("");
    } catch (e) {
      setErr(e.message);
    }
  }

  function handleSelectRequest(request) {
    const nextId = String(request?.chatId || "");
    if (!nextId) return;
    setSelectedChatId(nextId);
    navigate(`/app/chats/${nextId}`);
    openChatView();
  }

  async function handleAcceptMessageRequest() {
    if (!selectedIncomingRequest?.id || !accessToken || requestActionBusy) return;
    setRequestActionBusy(true);
    setErr("");
    try {
      const data = await messageRequestsApi.accept(accessToken, selectedIncomingRequest.id);
      const nextChatId = String(data?.chatId || selectedIncomingRequest.chatId || "");
      await Promise.all([loadChats(), loadMessageRequests()]);
      if (nextChatId) {
        setSelectedChatId(nextChatId);
        navigate(`/app/chats/${nextChatId}`);
        openChatView();
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setRequestActionBusy(false);
    }
  }

  async function handleDeclineMessageRequest() {
    if (!selectedIncomingRequest?.id || !accessToken || requestActionBusy) return;
    setRequestActionBusy(true);
    setErr("");
    try {
      await messageRequestsApi.decline(accessToken, selectedIncomingRequest.id);
      await loadMessageRequests();
      setSelectedChatId("");
      setMessages([]);
      navigate("/app/chats");
    } catch (e) {
      setErr(e.message);
    } finally {
      setRequestActionBusy(false);
    }
  }

  function toggleGroupMember(userId) {
    setGroupMembers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  async function createGroup(e) {
    e.preventDefault();
    setErr("");

    const memberIds = Array.from(groupMembers);
    if (memberIds.length === 0) {
      setErr("Select at least one friend");
      return;
    }

    try {
      const data = await chatsApi.createGroup(
        accessToken,
        groupName.trim(),
        memberIds
      );
      await loadChats();
      const nextId = String(data.chatId);
      setSelectedChatId(nextId);
      navigate(`/app/chats/${nextId}`);
      openChatView();
      setGroupName("");
      setGroupMembers(new Set());
      setShowGroupForm(false);
    } catch (e) {
      setErr(e.message);
    }
  }

  async function react(messageId, emoji) {
    setErr("");
    try {
      await messagesApi.react(accessToken, messageId, emoji);
      // don't manually edit state here
      // socket "message:reaction" will update everyone consistently
    } catch (e) {
      setErr(e.message);
    }
  }

  async function unreact(messageId) {
    setErr("");
    try {
      await messagesApi.unreact(accessToken, messageId);
    } catch (e) {
      setErr(e.message);
    }
  }

  function getUnsendPreview(message) {
    if (!message) return "this message";
    const rawText = String(message.text || "").trim();
    if (rawText) {
      return rawText.length > 120 ? `${rawText.slice(0, 117)}...` : rawText;
    }
    if (message.type === "image" || message.imageUrl) return "image";
    if (message.type === "video") return "video message";
    if (message.type === "audio") return "audio message";
    if (message.type === "file") {
      return message.fileName ? `file "${message.fileName}"` : "file";
    }
    return "this message";
  }

  function openUnsendModal(message) {
    const messageId = message?.id || message?._id;
    if (!messageId) return;
    setUnsendModal({
      messageId,
      preview: getUnsendPreview(message),
    });
    setMoreOpenFor(null);
  }

  async function confirmUnsendMessage() {
    if (!unsendModal?.messageId) return;
    setErr("");
    try {
      await messagesApi.delete(accessToken, unsendModal.messageId);
      setMoreOpenFor(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setUnsendModal(null);
    }
  }

  async function downloadFileMessage(messageId, fileName) {
    if (!messageId) return;
    setErr("");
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
    } catch (e) {
      setErr(e.message);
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

  function myReactionEmoji(m) {
    const mine = (m.reactions || []).find(
      (r) => String(r.userId) === String(user?.id)
    );
    return mine?.emoji || null;
  }

  function handleQueryChange(e) {
    setQuery(e.target.value);
  }

  function handleGroupNameChange(e) {
    setGroupName(e.target.value);
  }

  function handleToggleGroupForm() {
    setShowGroupForm((v) => !v);
  }

  function handleSelectChat(id) {
    const nextId = String(id);
    setSelectedChatId(nextId);
    navigate(`/app/chats/${nextId}`);
    openChatView();
    const chat = chats.find((c) => String(c._id) === nextId);
    if (chat) {
      markChatRead(
        nextId,
        chat.lastMessageAt || chat.updatedAt || new Date().toISOString(),
        chat.lastReadMessageId
      );
    }
  }

  async function handleDeleteChat(chat) {
    setErr("");
    setDeleteChatTarget(chat || null);
  }

  async function confirmDeleteChat() {
    if (!deleteChatTarget || deleteChatBusy) return;
    setDeleteChatBusy(true);
    setErr("");
    try {
      const cleared = await deleteChat(deleteChatTarget);
      if (cleared) setMessages([]);
      setDeleteChatTarget(null);
    } catch (error) {
      setErr(error.message);
    } finally {
      setDeleteChatBusy(false);
    }
  }

  function handleComposerBlur() {
    setShowMentions(false);
  }

  const typingEnabled =
    !isRequestLockedThread &&
    selectedChat?.messagingCaps?.typing !== false &&
    chatSettings?.typingIndicators !== false;

  function emitTypingStopFor(chatId) {
    if (!chatId || !typingEnabled) return;
    socket.emit("typing:stop", {
      chatId,
      user: { id: user?.id },
    });
  }

  function emitTypingStart() {
    if (!selectedChatId || !typingEnabled) return;
    if (typingActiveRef.current) return;
    typingActiveRef.current = true;
    socket.emit("typing:start", {
      chatId: selectedChatId,
      user: {
        id: user?.id,
        username: user?.username,
        avatarUrl: user?.avatarUrl || "",
      },
    });
  }

  function emitTypingStop() {
    if (!selectedChatId || !typingEnabled) return;
    if (!typingActiveRef.current) return;
    typingActiveRef.current = false;
    emitTypingStopFor(selectedChatId);
  }

  function handleTypingInput(value) {
    if (!typingEnabled || !selectedChatId) return;
    const hasText = String(value || "").trim().length > 0;
    if (hasText) {
      emitTypingStart();
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        emitTypingStop();
      }, 2000);
    } else {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      emitTypingStop();
    }
  }

  function handleComposerBlurWithTyping() {
    handleComposerBlur();
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    emitTypingStop();
  }

  useEffect(() => {
    const prev = prevChatIdRef.current;
    if (prev && prev !== selectedChatId && typingActiveRef.current) {
      emitTypingStopFor(prev);
      typingActiveRef.current = false;
    }
    prevChatIdRef.current = selectedChatId;
    return () => {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    };
  }, [selectedChatId]);

  function handleCloseReplyPreview() {
    setReplyingTo(null);
    setReactOpenFor(null);
    setMoreOpenFor(null);
  }

  function handleTextChange(value, cursor) {
    onChangeText(value, cursor);
    handleTypingInput(value);
  }

  async function handleSend(e) {
    const failure = await send(e);
    if (prevChatIdRef.current !== selectedChatId) return failure;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    emitTypingStop();
    return failure;
  }

  async function handleSendQuick(value) {
    const failure = await sendQuick(value);
    if (prevChatIdRef.current !== selectedChatId) return failure;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    emitTypingStop();
    return failure;
  }

  function resolveAvatarUrl(rawUrl) {
    return resolveAttachmentUrl(rawUrl || "", API_BASE);
  }

  function resolveSharedAttachmentUrl(rawUrl) {
    return resolveAttachmentUrl(rawUrl || "", API_BASE);
  }

  function drawCropPreview() {
    const canvas = cropCanvasRef.current;
    const img = cropImageRef.current;
    if (!canvas || !img) return;
    const size = canvas.width;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const baseScale = size / Math.min(img.width, img.height);
    const scale = baseScale * cropZoom;
    const renderW = img.width * scale;
    const renderH = img.height * scale;
    const maxX = Math.max(0, (renderW - size) / 2);
    const maxY = Math.max(0, (renderH - size) / 2);
    const clampedX = Math.min(maxX, Math.max(-maxX, cropOffset.x));
    const clampedY = Math.min(maxY, Math.max(-maxY, cropOffset.y));
    if (clampedX !== cropOffset.x || clampedY !== cropOffset.y) {
      setCropOffset({ x: clampedX, y: clampedY });
      return;
    }
    const x = (size - renderW) / 2 + clampedX;
    const y = (size - renderH) / 2 + clampedY;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, x, y, renderW, renderH);
  }

  // View models
  const visibleMessageIds = new Set(visibleMessages.map((message) => String(message.id || message._id)));
  function loadEarlierHistory() {
    if (messageLoad?.key !== location.key || !hasMore || isLoadingOlder) return;
    setHistoryError(null);
    loadOlder().catch((error) => setHistoryError({ scope: location.key, message: error.message || "Unable to load older messages." }));
  }

  const timeline = useMessageTimeline({
    scope: location.key,
    messages: visibleMessages,
    active: showChatRoomColumn && Boolean(displayedChatId),
    onBottomChange: setIsAtBottom,
    onReachTop: loadEarlierHistory,
  });
  function jumpFromFind(messageId) {
    setShowFindMessage(false);
    if (timeline.viewportRef.current) {
      timeline.jumpToMessage(messageId);
      return;
    }
    pendingFindJump.current = { id: messageId, scope: location.key };
    closeSettingsView();
  }

  const applyFindJump = useEffectEvent((id) => timeline.jumpToMessage(id));
  useEffect(() => {
    const jump = pendingFindJump.current;
    if (!jump || !showChatRoomColumn || messageLoad?.key !== location.key) return;
    pendingFindJump.current = null;
    if (jump.scope === location.key) applyFindJump(jump.id);
  }, [location.key, messageLoad?.key, showChatRoomColumn]);

  const readReceiptsEnabled =
    !isRequestLockedThread &&
    selectedChat?.messagingCaps?.readReceipts !== false &&
    chatSettings?.readReceipts !== false;
  const { readMapForChat } = useReadReceipts({
    accessToken,
    chatId: selectedChatId,
    userId: user?.id,
    messages: visibleMessages,
    isAtBottom,
    isActive: Boolean(selectedChatId),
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
  const reactionMessage = reactionModal && visibleMessages.find((message) => String(message.id || message._id) === String(reactionModal.messageId));
  const reactionModalView = reactionMessage && (
    <ReactionDetails
      reactions={reactionMessage.reactions || []}
      memberDirectory={memberDirectory}
      resolveAvatarUrl={resolveAvatarUrl}
      onClose={() => setReactionModal(null)}
    />
  );
  const unsendModalView = unsendModal && (
    <TimelineDialog title="Unsend message" onClose={() => setUnsendModal(null)}>
      <p className="mb-0 text-break">
        Are you sure you want to unsend the message: <strong>{unsendModal.preview}</strong>?
      </p>
      <div className="d-flex flex-wrap justify-content-end gap-2">
        <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => setUnsendModal(null)}>Cancel</button>
        <button type="button" className="btn btn-sm btn-danger" onClick={confirmUnsendMessage}>Unsend</button>
      </div>
    </TimelineDialog>
  );
  function renderSeenAvatar(member, size, title) {
    return <MessageAvatar src={resolveAvatarUrl(member?.avatarUrl || "")} name={member?.username} size={size} label={title} />;
  }
  const requestPeer = selectedIncomingRequest?.fromUser || null;
  const requestPeerName = String(requestPeer?.username || "").trim();
  const requestPeerAvatar = resolveAvatarUrl(requestPeer?.avatarUrl || "");
  const headerTitle = selectedChat
    ? isGroupChat
      ? selectedChat?.name || "Group chat"
      : getDisplayName(directPeer, nicknamesMap)
    : requestPeerName || "Message request";
  const directPeerName = selectedChat
    ? getDisplayName(directPeer, nicknamesMap)
    : requestPeerName;
  const directPeerUsername = String(
    selectedChat ? directPeer?.username || selectedChat?.otherUser?.username || "" : requestPeerName
  ).trim();
  const directPeerAvatar =
    selectedChat && (directPeer?.avatarUrl || selectedChat?.otherUser?.avatarUrl)
      ? (directPeer?.avatarUrl || selectedChat?.otherUser?.avatarUrl).startsWith("http://") ||
        (directPeer?.avatarUrl || selectedChat?.otherUser?.avatarUrl).startsWith("https://")
        ? (directPeer?.avatarUrl || selectedChat?.otherUser?.avatarUrl)
        : `${API_BASE}${directPeer?.avatarUrl || selectedChat?.otherUser?.avatarUrl}`
      : requestPeerAvatar;
  const directPeerOnline = Boolean(selectedChat?.otherUser?.isOnline && !isRequestLockedThread);
  const groupAvatar = selectedChat?.avatarUrl
    ? selectedChat.avatarUrl.startsWith("http://") ||
      selectedChat.avatarUrl.startsWith("https://")
      ? selectedChat.avatarUrl
      : `${API_BASE}${selectedChat.avatarUrl}`
    : "";

  const typingUsers = useMemo(() => {
    const chatTyping = typingByChat[String(selectedChatId)] || {};
    return Object.values(chatTyping)
      .map((entry) => entry.user)
      .filter(Boolean)
      .filter((u) => String(u.id) !== String(user?.id));
  }, [typingByChat, selectedChatId, user?.id]);
  const normalizeLocationPrivacy = (value) => {
    const normalized = String(value || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_");
    if (normalized === "public") return "public";
    if (normalized === "friends") return "friends";
    if (normalized === "only_me" || normalized === "onlyme") return "only_me";
    return "";
  };
  const showDirectChatEmptyState = Boolean(
    selectedChat && isDirectChat && visibleMessages.length === 0
  );
  const emptyIntroDisplayName =
    emptyDirectPeerProfile?.displayName || directPeerName || "User";
  const emptyIntroUsername = String(
    emptyDirectPeerProfile?.username ||
      selectedChat?.otherUser?.username ||
      directPeer?.username ||
      ""
  ).replace(/^@+/, "");
  const emptyIntroMutualCount = Number.isFinite(emptyDirectPeerProfile?.mutualFriendsCount)
    ? emptyDirectPeerProfile.mutualFriendsCount
    : 0;
  const emptyIntroMutualLabel =
    emptyIntroMutualCount > 0
      ? `${emptyIntroMutualCount} mutual friends`
      : "No mutual friends";
  const emptyIntroAvatarUrl = resolveAvatarUrl(
    emptyDirectPeerProfile?.avatarUrl ||
      directPeer?.avatarUrl ||
      selectedChat?.otherUser?.avatarUrl ||
      ""
  );
  const emptyIntroProvince =
    typeof emptyDirectPeerProfile?.location === "string"
      ? String(emptyDirectPeerProfile.location).trim()
      : String(emptyDirectPeerProfile?.location?.province || "").trim();
  const emptyIntroLocationPrivacy = normalizeLocationPrivacy(
    emptyDirectPeerProfile?.locationPrivacy
  );
  const emptyIntroIsFriend =
    emptyDirectPeerProfile?.isFriend === true ||
    emptyDirectPeerProfile?.relationship === "friends";
  const canShowEmptyIntroLocation = Boolean(emptyIntroProvince) && (
    emptyIntroLocationPrivacy === "public" ||
    (emptyIntroLocationPrivacy === "friends" && emptyIntroIsFriend)
  );

  const handleJoinGroupCall = useCallback(
    async (callIdOverride = "") => {
      if (!GROUP_CALLS_ENABLED) {
        setCallDebug("Group calls are disabled.");
        return;
      }
      if (!selectedChatId) return;
      const joinRes = await joinGroupCall({
        chatId: selectedChatId,
        callId: callIdOverride || selectedOngoingGroupCall?.callId || "",
        chatName: selectedChat?.displayName || selectedChat?.name || "",
        startedByName:
          selectedOngoingGroupCall?.startedByName ||
          selectedChat?.ongoingCall?.startedByName ||
          "",
      });
      if (!joinRes?.ok) {
        setCallDebug(joinRes?.message || "Failed to join group call.");
      }
    },
    [
      joinGroupCall,
      selectedChat?.displayName,
      selectedChat?.name,
      selectedChat?.ongoingCall?.startedByName,
      selectedChatId,
      selectedOngoingGroupCall?.callId,
      selectedOngoingGroupCall?.startedByName,
    ]
  );

  const handleStartCall = useCallback(async () => {
    if (!selectedChatId) {
      setCallDebug("Select a chat first.");
      return;
    }
    if (isInCall) {
      setCallDebug("You're already in a call.");
      return;
    }
    if (!socket.connected) {
      setCallDebug("Socket not connected. Try refreshing.");
      return;
    }

    if (isGroupChat) {
      if (!GROUP_CALLS_ENABLED) {
        setCallDebug("Group calls are disabled.");
        return;
      }
      if (selectedChat?.messagingCaps?.calls === false) {
        setCallDebug("Only admins can start calls in this chat.");
        return;
      }
      if (selectedOngoingGroupCall?.callId) {
        await handleJoinGroupCall(selectedOngoingGroupCall.callId);
        return;
      }
      const result = await startGroupCall({
        chatId: selectedChatId,
        callType: "audio",
      });
      if (!result?.ok) {
        setCallDebug(result?.message || "Failed to start group call.");
      }
      return;
    }

    if (!isDirectChat || !directPeerId) {
      setCallDebug("Call unavailable: select a direct chat first.");
      return;
    }

    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const url = `${window.location.origin}/call?callId=${encodeURIComponent(
      callId
    )}&chatId=${encodeURIComponent(selectedChatId)}&peerId=${encodeURIComponent(
      directPeerId
    )}&role=caller`;
    const callWindow = window.open(url, "_blank", "popup=yes,width=980,height=720");
    if (callWindow) {
      try {
        callWindow.opener = null;
      } catch {
        // ignore
      }
    }
    if (!callWindow) {
      setCallDebug("Pop-up blocked. Allow popups for this site to start a call.");
      return;
    }
    startCall({
      callId,
      chatId: selectedChatId,
      peerId: directPeerId,
      peerName: directPeerName,
      peerAvatar: directPeerAvatar || "",
      skipOpen: true,
      caller: user
        ? {
            id: user.id,
            username: user.username,
            avatarUrl: user.avatarUrl || "",
          }
        : null,
    });
  }, [
    directPeerAvatar,
    directPeerId,
    directPeerName,
    handleJoinGroupCall,
    isDirectChat,
    isGroupChat,
    isInCall,
    selectedChat?.messagingCaps?.calls,
    selectedChatId,
    selectedOngoingGroupCall?.callId,
    socket.connected,
    startCall,
    startGroupCall,
    user,
  ]);


  const messageItems = visibleMessages.map((m, idx) => {
    const isDeletedMessage =
      String(m.type) === "system" ||
      /deleted a message/i.test(String(m.text || ""));

    const isMine = String(m.sender?.id) === String(user?.id);
    const displayName = getDisplayName(m.sender, nicknamesMap);
    const imageUrl = m.imageUrl
      ? m.imageUrl.startsWith("http://") || m.imageUrl.startsWith("https://")
        ? m.imageUrl
        : `${API_BASE}${m.imageUrl}`
      : "";
    const fileUrl = m.fileUrl
      ? m.fileUrl.startsWith("http://") || m.fileUrl.startsWith("https://")
        ? m.fileUrl
        : `${API_BASE}${m.fileUrl}`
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
    const showName = showTimestamp || !sameSenderPrev;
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
        : `${API_BASE}${m.sender.avatarUrl}`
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
    const isMemberNotice =
      String(m.type) === "system" &&
      /(added|removed|left the chat|joined the chat|requested to add|requested to join)/i.test(
        String(m.text || "")
      );
    const isSystemNotice =
      String(m.type) === "system" &&
      /(changed the group name|updated the group photo|changed .* nickname|made .* admin|removed .* admin|changed the emoji|change the emoji)/i.test(
        String(m.text || "")
      );
    const reactedEmojis = new Set(
      (m.reactions || [])
        .filter((r) => String(r.userId) === String(user?.id))
        .map((r) => r.emoji)
        .filter(Boolean)
    );
    const onReplyToggle = () => {
      const mid = m.id || m._id;

      // toggle reply: click again closes
      setReplyingTo((prev) => {
        if (prev && String(prev.id) === String(mid)) return null;
        return {
          id: mid,
          senderName: displayName || "Unknown",
          text: m.text,
        };
      });

      setReactOpenFor(null); // close emoji picker if open
      setMoreOpenFor(null);
    };

    const onReactToggle = () => {
      const mid = m.id || m._id;
      setReactOpenFor((prev) => (String(prev) === String(mid) ? null : mid));
      setMoreOpenFor(null);
    };

    const onMoreToggle = () => {
      const mid = m.id || m._id;
      setMoreOpenFor((prev) => (String(prev) === String(mid) ? null : mid));
      setReactOpenFor(null);
    };

    const onEmojiPick = (emoji) => {
      const current = myReactionEmoji(m);
      if (current === emoji) unreact(messageId);
      else react(messageId, emoji);
      setReactOpenFor(null);
    };

    const reactions = hasReactions && reactionsSummary.length > 0 && (
      <MessageReactions
        reactionsSummary={reactionsSummary}
        onOpenReactions={() =>
          setReactionModal({
            messageId,
          })
        }
      />
    );
    let seenIndicator = null;
    if (readReceiptsEnabled && !isDeletedMessage) {
      const readersForMessage = seenReadersByMessage.get(String(messageId)) || [];
      const eligibleReaders = isGroupChat
        ? readersForMessage.filter((r) => memberDirectory.has(String(r.userId)))
        : readersForMessage;
      if (eligibleReaders.length > 0) {
        const readerEntries = eligibleReaders.map((r) => {
          const member = memberDirectory.get(String(r.userId));
          return {
            member:
              member || {
              id: r.userId,
              username: "User",
              avatarUrl: "",
            },
            readAt: r.readAt || null,
          };
        });
        const formatSeenTitle = (member, readAt) => {
          const seenName =
            String(getDisplayName(member, nicknamesMap) || member?.username || "Someone").trim() ||
            "Someone";
          const seenTime = readAt
            ? new Date(readAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })
            : "";
          return seenTime ? `Seen by ${seenName} at ${seenTime}` : `Seen by ${seenName}`;
        };
        const visibleReaderEntries = readerEntries.slice(0, 6);
        const remaining = Math.max(0, readerEntries.length - visibleReaderEntries.length);
        const names = readerEntries
          .map(({ member }) => getDisplayName(member, nicknamesMap) || member?.username || "Someone")
          .join(", ");
        if (visibleReaderEntries.length === 1) {
          const onlyEntry = visibleReaderEntries[0];
          const title = formatSeenTitle(onlyEntry.member, onlyEntry.readAt);
          seenIndicator = (
            <div className="d-inline-flex align-items-center gap-1">
              {renderSeenAvatar(onlyEntry.member, 16, title)}
            </div>
          );
        } else {
          seenIndicator = (
            <div className="d-inline-flex flex-wrap align-items-center gap-1" title={names ? `Seen by ${names}` : "Seen"}>
              {visibleReaderEntries.map(({ member, readAt }) => (
                <span key={member.id || member._id || member.username}>
                  {renderSeenAvatar(
                    member,
                    14,
                    formatSeenTitle(member, readAt)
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

    if (isMemberNotice || isSystemNotice) {
      const label = String(m.text || "")
        .trim();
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
          showName={showName}
          showAvatar={showAvatar}
          senderAvatar={senderAvatar}
          sameSenderPrev={sameSenderPrev}
          onDownloadFile={() =>
            downloadFileMessage(messageId, m.fileName || "file")
          }
          onReplyToggle={onReplyToggle}
          onReactToggle={onReactToggle}
          onMoreToggle={onMoreToggle}
          onUnsend={() => openUnsendModal(m)}
          onDeleteForMe={() => deleteForMe(messageId)}
          showPicker={showPicker}
          showMoreMenu={showMoreMenu}
          canUnsend={isMine}
          canDeleteForMe
          emojiOptions={REACTION_EMOJIS}
          reactedEmojis={reactedEmojis}
          onEmojiPick={onEmojiPick}
          renderMessageText={renderMessageText}
          onReplyJump={visibleMessageIds.has(String(m.replyTo)) ? () => timeline.jumpToMessage(m.replyTo) : undefined}
        reactions={reactions}
        seenIndicator={seenIndicator}
        onImageClick={(msg) => {
          if (!msg?.imageUrl) return;
          setMediaViewer({
            type: "image",
            url: msg.imageUrl,
          });
        }}
        onCallBack={() => {
          if (!isDirectChat || !directPeerId || !selectedChatId) return;
          handleStartCall();
        }}
        ongoingGroupCallState={
          GROUP_CALLS_ENABLED && selectedOngoingGroupCall
            ? {
                ...selectedOngoingGroupCall,
                currentUserId: String(user?.id || ""),
                joinedUserIds:
                  selectedOngoingGroupCall.joinedUserIds ||
                  (selectedOngoingGroupCall.participants || []).map((p) =>
                    String(p.userId || "")
                  ),
              }
            : null
        }
        onJoinGroupCall={
          GROUP_CALLS_ENABLED
            ? () => {
                if (!isGroupChat) return;
                handleJoinGroupCall(m.meta?.callId || "");
              }
            : null
        }
      />
    </MessageEntry>
  );
});

  // Render
  return (
    <div className="container-fluid h-100 d-flex flex-column">
      {deleteChatTarget && (
        <DeleteChatDialog
          error={err}
          busy={deleteChatBusy}
          onClose={() => setDeleteChatTarget(null)}
          onConfirm={confirmDeleteChat}
        />
      )}
      {reactionModalView}
      {unsendModalView}
      {mediaViewer?.url && (
        <TimelineDialog title="Shared media" onClose={() => setMediaViewer(null)}>
          {mediaViewer.type === "video" ? (
            <video controls className="w-100 rounded-3" src={mediaViewer.url} />
          ) : (
            <img src={mediaViewer.url} alt="Shared media" className="img-fluid rounded-3" />
          )}
        </TimelineDialog>
      )}
      {panelError && !deleteChatTarget && (!showGroupForm || !showSidebarColumn) && (
        <div className="flex-shrink-0">
          <ChatNotice tone="danger" role="alert">
            {panelError}
          </ChatNotice>
        </div>
      )}

      <div className="flex-grow-1 overflow-hidden">
      <div className="row gx-2 h-100">
      {/* Left: chat list + search */}
      {showSidebarColumn && (
      <div className={`${sidebarColClass} h-100`} ref={sidebarColumn}>
        <ChatsSidebar
          userId={user?.id}
          query={query}
          onQueryChange={handleQueryChange}
          onSearch={onSearch}
          results={results}
          onStartChatWith={startChatWith}
          showGroupForm={showGroupForm}
          onToggleGroupForm={handleToggleGroupForm}
          createGroup={createGroup}
          groupName={groupName}
          onGroupNameChange={handleGroupNameChange}
          friends={friends}
          groupMembers={groupMembers}
          onToggleGroupMember={toggleGroupMember}
          groupError={err}
          chats={chats}
          loadingChats={loadingChats}
          messageRequests={messageRequests}
          selectedChatId={routeChatId || location.state?.previousChatId}
          onSelectChat={handleSelectChat}
          onSelectRequest={handleSelectRequest}
          API_BASE={API_BASE}
          onTogglePin={togglePin}
          muteOptions={MUTE_DURATION_OPTIONS}
          onSetMuteDuration={(chat, ms) => setChatMute(chat._id, ms)}
          onDeleteChat={handleDeleteChat}
          formatTime={formatRelativeTime}
        />
      </div>
      )}

      {/* Right: chat room */}
      {showChatRoomColumn && (
      <div className={`${roomColClass} h-100`}>
        <ChatRoom
          selectedChatId={displayedChatId}
          viewportRef={timeline.viewportRef}
          onTimelineScroll={timeline.onScroll}
          messagesLoading={messageLoad?.key !== location.key}
          emptyContent={routeChatId ? (
            <div className="p-2">
              {isSingleColumn && (
                <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm mb-2" onClick={handleBackToSidebar}>
                  Back to chats
                </button>
              )}
              <p role="status" className="text-body-secondary mb-0">
                {loadingChats ? "Loading conversation…" : routeLoad.error || messageLoadError || "This conversation is unavailable."}
              </p>
            </div>
          ) : undefined}
          header={
            <ChatHeader
              headingRef={roomHeading}
              username={user?.username}
              title={headerTitle}
              avatarUrl={
                isIncomingRequestThread
                  ? directPeerAvatar
                  : isDirectChat
                    ? directPeerAvatar
                    : groupAvatar
              }
              avatarFallbackText={
                isIncomingRequestThread
                  ? requestPeerName
                  : isDirectChat
                    ? directPeerUsername || directPeerName
                    : headerTitle
              }
              isOnline={isDirectChat ? directPeerOnline : false}
              isMuted={isMuted}
              showBackButton={isSingleColumn && Boolean(selectedChatId)}
              onBack={handleBackToSidebar}
              showCallButton={
                Boolean(selectedChatId) &&
                !isIncomingRequestThread &&
                (isDirectChat || (GROUP_CALLS_ENABLED && isGroupChat)) &&
                selectedChat?.messagingCaps?.calls !== false
              }
              disableCallButton={isInCall}
              onCall={handleStartCall}
              showSettingsToggle={Boolean(selectedChatId)}
              isSettingsVisible={showChatSettingsPanel}
              onToggleSettings={toggleSettingsView}
              groupCallBanner={
                GROUP_CALLS_ENABLED && isGroupChat && selectedOngoingGroupCall?.callId ? (
                  <GroupCallHeaderBanner
                    startedByName={selectedOngoingGroupCall.startedByName || "Unknown"}
                    participantCount={selectedOngoingGroupCall.participantCount || 0}
                    onJoin={() => handleJoinGroupCall(selectedOngoingGroupCall.callId)}
                    canJoin
                  />
                ) : null
              }
            />
          }
          topContent={
            <>
              {isLoadingOlder && <p role="status" className="small text-body-secondary mb-1">Loading older messages…</p>}
              {historyError?.scope === location.key && (
                <p role="alert" className="small text-danger mb-1">
                  {historyError.message} <button type="button" className="btn btn-sm btn-link" onClick={loadEarlierHistory}>Retry</button>
                </p>
              )}
              {callDebug && (
                <ChatNotice tone="info">{callDebug}</ChatNotice>
              )}
              {blockedByMe ? (
                <ChatNotice tone="warning" className="d-flex align-items-center gap-2">
                  You blocked this user.
                </ChatNotice>
              ) : null}
            </>
          }
          messageList={showDirectChatEmptyState ? (
            <EmptyTimeline avatar={emptyIntroAvatarUrl} name={emptyIntroDisplayName} handle={emptyIntroUsername}>
              {canShowEmptyIntroLocation && <div className="small text-body-secondary">Lives in {emptyIntroProvince}</div>}
              <div className="small text-body-secondary">{emptyIntroMutualLabel}</div>
            </EmptyTimeline>
          ) : messageItems.length ? (
            <MessageList items={messageItems} />
          ) : <p className="text-body-secondary text-center small py-3">No messages yet.</p>}
          replyPreview={
            <ReplyPreviewBar
              replyingTo={replyingTo}
              onClose={handleCloseReplyPreview}
            />
          }
          typingIndicator={
            typingEnabled && typingUsers.length > 0 ? (
              <div className="d-flex align-items-center gap-1 small text-body-secondary pb-1">
                <MessageAvatar src={resolveAvatarUrl(typingUsers[0]?.avatarUrl || "")} name={typingUsers[0]?.username} size={16} />
                <span>Typing...</span>
              </div>
            ) : null
          }
          composerTopContent={
            <>
              {isIncomingRequestThread ? (
                <div className="alert alert-secondary d-flex flex-wrap align-items-center justify-content-between gap-2 small text-break p-2 mb-1">
                  <div className="text-break">
                    Message request from @{requestPeerName || "user"}
                  </div>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-dark"
                      onClick={handleAcceptMessageRequest}
                      disabled={requestActionBusy}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary"
                      onClick={handleDeclineMessageRequest}
                      disabled={requestActionBusy}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ) : null}
              {isPendingOutgoingRequest ? (
                <ChatNotice tone="info">
                  Message request sent. You can send more after it is accepted.
                </ChatNotice>
              ) : null}
              {isDeclinedOutgoingRequest ? (
                <ChatNotice tone="muted">
                  Your message request was declined.
                </ChatNotice>
              ) : null}
              {blockedByOther ? (
                <ChatNotice tone="danger" className="d-flex align-items-center gap-2">
                  <span className="d-inline-flex flex-shrink-0" aria-hidden="true">
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill="currentColor"
                    >
                      <path d="M17 8h-1V6a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V6Zm7 12H7v-8h10v8Z" />
                    </svg>
                  </span>
                  You've been blocked by this user.
                </ChatNotice>
              ) : null}
              {isHistoryOnlyChat ? (
                <ChatNotice tone="muted" className="d-flex align-items-center gap-2">
                  You were removed from this chat. You can read past messages only.
                </ChatNotice>
              ) : null}
            </>
          }
          composer={
            <MessageComposer
              key={`${selectedChatId}:${composerDisabled}`}
              text={text}
              onChangeText={handleTextChange}
              onInputBlur={handleComposerBlurWithTyping}
              showMentions={showMentions}
              mentionCandidates={mentionCandidates}
              onInsertMention={insertMention}
              onDismissMentions={() => setShowMentions(false)}
              API_BASE={API_BASE}
              onSend={handleSend}
              onSendQuick={handleSendQuick}
              onSendImage={sendImage}
              onSendVoice={sendVoice}
              defaultSendEmoji={defaultSendEmoji}
              disabled={composerDisabled}
            />
          }
        />
      </div>
      )}

      {showSettingsColumn && (
      <div className={`${settingsColClass} h-100`}>
        <section aria-label="Chat settings" className="border rounded-3 p-2 h-100 overflow-y-auto bg-body">
          <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
            <div className="fw-bold mb-0">Chat settings</div>
            {isCompactTwoColumn && Boolean(selectedChatId) && (
              <button
                type="button"
                className="btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm px-2"
                onClick={closeSettingsView}
                aria-label="Back to chat"
                title="Back to chat"
              >
                <span aria-hidden="true">←</span>
              </button>
            )}
          </div>
          {!selectedChatId && (
            <div className="text-muted small">
              Select a chat to manage members and settings.
            </div>
          )}
          {isIncomingRequestThread && (
            <div className="text-muted small">
              Review this message request in the chat panel and accept or decline it.
            </div>
          )}
          <FindMessageOverlay
            isOpen={showFindMessage}
            selectedChatId={selectedChatId}
            onClose={closeOverlay}
            findQuery={findQuery}
            onFindQueryChange={(e) => setFindQuery(e.target.value)}
            onClearQuery={() => setFindQuery("")}
            findResults={findResults}
            jumpToMessage={jumpFromFind}
            highlightMatches={highlightMatches}
            resolveAvatarUrl={resolveAvatarUrl}
          />
          <SharedOverlay
            panel={showSharedPanel}
            selectedChatId={selectedChatId}
            onClose={closeOverlay}
            openSharedPanel={openSharedPanel}
            attachmentsData={attachmentsData}
            sharedMediaGroups={sharedMediaGroups}
            sharedFileGroups={sharedFileGroups}
            sharedLinkGroups={sharedLinkGroups}
            resolveAttachmentUrl={resolveSharedAttachmentUrl}
            formatFileSize={formatFileSize}
            onDownload={downloadFileMessage}
            onMediaClick={(url, type) => {
              if (!url) return;
              setMediaViewer({ type, url });
            }}
          />
          <div hidden={showFindMessage || Boolean(showSharedPanel)}>
            {settingsError && !settingsDialogOpen && <ChatNotice tone="danger" role="alert">{settingsError}</ChatNotice>}
            {selectedChatId && !isGroupChat && !isIncomingRequestThread && (
              <div className="d-flex flex-column gap-2">
                <div className="d-flex flex-column align-items-center gap-2 text-center">
                  <MessageAvatar src={directPeerAvatar} name={directPeerUsername || directPeerName} size={64} />
                  <h2 className="h5 mb-0 text-break">{directPeerName}</h2>
                  {directPeerOnline && <span className="badge text-bg-secondary">Online</span>}
                  {settingsActions}
                </div>
                {settingsSections}
              </div>
            )}
            {selectedChatId && isGroupChat && (groupSettings ? (
              <GroupSettingsPanel
                groupSettings={groupSettings}
                isGroupAdmin={isGroupAdmin}
                groupAvatarUploading={settingsBusy}
                onUploadAvatar={() => groupPhotoInputRef.current?.click()}
                onLeaveGroup={() => setLeaveGroupModalOpen(true)}
                canLeave={canLeave}
                leaveLabel={isHangoutChat ? "Leave hangout" : "Leave group"}
                resolveAvatarUrl={resolveAvatarUrl}
                headerActions={settingsActions}
                accordionSections={settingsSections}
              />
            ) : groupError ? (
              <ChatNotice tone="danger" role="alert">{groupError} <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" onClick={retryGroup}>Retry</button></ChatNotice>
            ) : <p role="status" className="small text-body-secondary">Loading group settings…</p>)}
          </div>
          {settingsDialogOpen && renderSettingsDialogs()}
        </section>
      </div>
      )}
      </div>
      </div>
    </div>
  );
}
