import { useEffect, useId, useRef, useState } from "react";
import bootstrap from "bootstrap/dist/js/bootstrap.bundle.min.js";
import ChatSidebarHeader from "./ChatSidebarHeader";
import ChatModeToggle from "./ChatModeToggle";
import { GROUP_CALLS_ENABLED } from "../../../../shared/constants/featureFlags.js";
import { useDarkMode } from "../../../../shared/ui/theme.js";

function ChatAvatar({ url, name, apiBase, size = 40 }) {
  const [failedSrc, setFailedSrc] = useState("");
  const src = url && (/^https?:\/\//.test(url) ? url : `${apiBase}${url}`);
  return src && src !== failedSrc ? (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="rounded-circle object-fit-cover flex-shrink-0"
      onError={() => setFailedSrc(src)}
    />
  ) : (
    <svg width={size} height={size} aria-hidden="true" className="rounded-circle flex-shrink-0 bg-body-secondary">
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor">
        {String(name || "").trim().charAt(0).toUpperCase() || "?"}
      </text>
    </svg>
  );
}

function ChatRowMenu({ chat, title, archived, onArchive, onPin, muteOptions, onMute, onDelete }) {
  const trigger = useRef(null);
  const firstAction = useRef(null);
  const [showDurations, setShowDurations] = useState(false);
  const { isPinned, isMuted } = chat.settings || {};

  useEffect(() => {
    const toggle = trigger.current;
    // Fixed Popper positioning lets the menu extend beyond the scrollable list.
    const dropdown = bootstrap.Dropdown.getOrCreateInstance(toggle, {
      popperConfig: (config) => ({ ...config, strategy: "fixed" }),
    });
    function resetDurations() {
      setShowDurations(false);
    }
    toggle.addEventListener("hidden.bs.dropdown", resetDurations);
    return () => {
      toggle.removeEventListener("hidden.bs.dropdown", resetDurations);
      dropdown.hide();
      dropdown.dispose();
    };
  }, []);

  useEffect(() => {
    if (trigger.current.getAttribute("aria-expanded") === "true") {
      bootstrap.Dropdown.getInstance(trigger.current)?.update();
      firstAction.current?.focus();
    }
  }, [showDurations]);

  function runAction(action) {
    bootstrap.Dropdown.getInstance(trigger.current)?.hide();
    trigger.current.focus();
    action();
  }

  return (
    <div className="dropdown flex-shrink-0">
      <button
        ref={trigger}
        type="button"
        className="btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm px-2"
        aria-label={`More chat actions for ${title}`}
        data-bs-toggle="dropdown"
        aria-expanded="false"
      >
        <span aria-hidden="true">…</span>
      </button>
      <ul className="dropdown-menu dropdown-menu-end shadow-sm">
        {showDurations ? (
          <>
            <li>
              <button ref={firstAction} type="button" className="dropdown-item" onClick={(event) => {
                event.stopPropagation();
                setShowDurations(false);
              }}>
                Back
              </button>
            </li>
            <li><hr className="dropdown-divider" /></li>
            {muteOptions.map(({ key, label, ms }) => (
              <li key={key}>
                <button type="button" className="dropdown-item" onClick={() => runAction(() => onMute(chat, ms))}>
                  {label}
                </button>
              </li>
            ))}
            {isMuted && (
              <li>
                <button type="button" className="dropdown-item" onClick={() => runAction(() => onMute(chat, null))}>
                  Turn off mute
                </button>
              </li>
            )}
          </>
        ) : (
          <>
            <li>
              <button ref={firstAction} type="button" className="dropdown-item" onClick={() => runAction(() => onPin(chat))}>
                {isPinned ? "Unpin" : "Pin"}
              </button>
            </li>
            <li>
              <button type="button" className="dropdown-item" onClick={(event) => {
                if (isMuted) {
                  runAction(() => onMute(chat, null));
                } else {
                  event.stopPropagation();
                  setShowDurations(true);
                }
              }}>
                {isMuted ? "Unmute" : "Mute"}
              </button>
            </li>
            <li>
              <button type="button" className="dropdown-item" onClick={() => runAction(onArchive)}>
                {archived ? "Unarchive" : "Archive"}
              </button>
            </li>
            <li><hr className="dropdown-divider" /></li>
            <li>
              <button type="button" className="dropdown-item text-danger" onClick={() => runAction(() => onDelete(chat))}>
                Delete
              </button>
            </li>
          </>
        )}
      </ul>
    </div>
  );
}

function statusBadge(text) {
  return <span key={text} className="badge text-bg-secondary text-wrap text-start">{text}</span>;
}

function ConversationButton({ active, title, preview, time, avatar, badges, onClick }) {
  return (
    <button
      type="button"
      className="focus-ring focus-ring-secondary btn btn-sm text-body flex-grow-1 overflow-hidden d-flex align-items-center gap-2 text-start text-wrap px-2 py-2"
      aria-current={active ? "true" : undefined}
      onClick={onClick}
    >
      {avatar}
      <span className="d-block overflow-hidden">
        <span className="d-block fw-semibold text-break">{title}</span>
        <span className="d-block text-truncate text-body-secondary">{preview}</span>
        {time && <span className="d-block small text-body-secondary">{time}</span>}
        {badges.length > 0 && <span className="d-flex flex-wrap gap-1 mt-1">{badges.map(statusBadge)}</span>}
      </span>
    </button>
  );
}

function SidebarDialog({ title, onClose, busy = false, children }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    const restoreFocus = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (restoreFocus?.isConnected) restoreFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="col-11 col-sm-8 col-lg-5 col-xl-4 rounded-4 border bg-body text-body p-0 shadow"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="modal-content">
        <div className="modal-header sticky-top bg-body border-bottom p-3">
          <h2 id={titleId} className="h5 mb-0">{title}</h2>
          <button type="button" className="btn-close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose} disabled={busy} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function DeleteChatDialog({ error, busy, onClose, onConfirm }) {
  return (
    <SidebarDialog title="Delete chat" onClose={onClose} busy={busy}>
      <div className="modal-body p-3">
        {error && <p role="alert" className="alert alert-danger text-break">{error}</p>}
        <p className="mb-0">Delete this chat from your sidebar? This only removes it for you.</p>
      </div>
      <div className="modal-footer border-top gap-2 p-3">
        <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm}>
          {busy ? "Deleting..." : "Delete"}
        </button>
      </div>
    </SidebarDialog>
  );
}

function CreateGroupDialog({
  error, onClose, onSubmit, name, onNameChange, search, onSearchChange,
  friends, members, onToggleMember, apiBase, submitClass,
}) {
  return (
    <SidebarDialog title="Create group" onClose={onClose}>
      <form onSubmit={onSubmit}>
        <div className="modal-body p-3">
          {error && <p role="alert" className="alert alert-danger text-break">{error}</p>}
          <label className="d-block mb-3">
            <span className="form-label">Group name</span>
            <input className="form-control" placeholder="Group name" value={name} onChange={onNameChange} />
          </label>
          <label className="d-block mb-3">
            <span className="form-label">Search friends</span>
            <input
              type="search"
              className="form-control"
              placeholder="Search friends..."
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </label>
          {friends.length === 0 ? (
            <p className="small text-body-secondary mb-0">No friends found.</p>
          ) : (
            <div className="list-group">
              {friends.map(({ user }) => (
                <label key={user?.id} className="list-group-item list-group-item-action d-flex align-items-center gap-2">
                  <ChatAvatar apiBase={apiBase} url={user?.avatarUrl} name={user?.username} size={32} />
                  <span className="text-break">{user?.username || "Unknown"}</span>
                  <input
                    className="ms-auto flex-shrink-0"
                    type="checkbox"
                    checked={members.has(user?.id)}
                    onChange={() => onToggleMember(user?.id)}
                  />
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="modal-footer sticky-bottom bg-body border-top p-3">
          <button type="submit" className={submitClass}>Create group</button>
        </div>
      </form>
    </SidebarDialog>
  );
}

export default function ChatsSidebar({
  userId, query, onQueryChange, onSearch, results, onStartChatWith,
  showGroupForm, onToggleGroupForm, createGroup, groupName, onGroupNameChange,
  friends, groupMembers, onToggleGroupMember, groupError,
  chats, loadingChats, messageRequests, selectedChatId, onSelectChat, onSelectRequest,
  API_BASE, onTogglePin, muteOptions, onSetMuteDuration, onDeleteChat, formatTime,
}) {
  const [groupSearch, setGroupSearch] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sidebarMode, setSidebarMode] = useState("chats");
  // Archive stays local to the mounted sidebar until the API supports persistence.
  const [archivedChatIds, setArchivedChatIds] = useState(new Set());
  const list = useRef(null);
  const dark = useDarkMode();
  const submitClass = dark ? "btn btn-light btn-sm" : "btn btn-dark btn-sm";
  const isChats = sidebarMode === "chats";
  const isArchive = sidebarMode === "archive";

  useEffect(() => {
    const handle = setTimeout(() => {
      setDebouncedQuery(String(query || "").trim().toLowerCase());
    }, 200);
    return () => clearTimeout(handle);
  }, [query]);

  const visibleChats = (chats || []).filter((chat) => {
    if (archivedChatIds.has(String(chat._id || "")) !== isArchive) return false;
    if (isArchive || !debouncedQuery) return true;
    const title = String(chat.displayName || chat.type || "").toLowerCase();
    const preview = String(chat.lastMessageText || chat.lastMessage?.text || "").toLowerCase();
    return title.includes(debouncedQuery) || preview.includes(debouncedQuery);
  });
  const requests = messageRequests || [];
  const filteredFriends = friends.filter(({ user }) =>
    String(user?.username || user?.email || "").toLowerCase().includes(groupSearch.toLowerCase())
  );

  function toggleArchive(id) {
    list.current?.focus({ preventScroll: true });
    setArchivedChatIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderChat(chat) {
    const id = String(chat._id);
    const isDirect = chat.type === "direct";
    const title = String(chat.displayName || chat.type || "");
    const active = id === String(selectedChatId);
    const lastMessageAt = chat.lastMessageAt ? new Date(chat.lastMessageAt).getTime() : 0;
    const lastReadAt = chat.lastReadAt ? new Date(chat.lastReadAt).getTime() : 0;
    const unread = lastMessageAt > lastReadAt && (!userId || String(chat.lastMessageSenderId || "") !== String(userId));
    const requestLabel = chat.requestStatus === "pending_outgoing"
      ? "Message request sent"
      : chat.requestStatus === "declined_outgoing" ? "Message request declined" : "";
    const preview = requestLabel || String(chat.lastMessageText || chat.lastMessage?.text || "").trim() || "No messages yet";
    const badges = [
      unread && "Unread",
      isDirect && chat.otherUser?.isOnline && "Online",
      GROUP_CALLS_ENABLED && (chat.type === "group" || chat.type === "hangout") && chat.ongoingCall?.callId && "Ongoing call",
      chat.settings?.isPinned && "Pinned",
      chat.settings?.isMuted && "Muted",
    ].filter(Boolean);

    return (
      <li key={id} className={`d-flex align-items-center gap-1 pe-2 rounded-3 border ${active ? "bg-body-secondary border-secondary" : "border-secondary-subtle"}`}>
        <ConversationButton
          active={active}
          title={title}
          avatar={<ChatAvatar apiBase={API_BASE} name={isDirect ? chat.otherUser?.username || chat.otherUser?.displayName || title : title} url={isDirect ? chat.otherUser?.avatarUrl : chat.avatarUrl} />}
          badges={badges}
          preview={preview}
          time={formatTime?.(chat.lastMessageAt || chat.updatedAt)}
          onClick={() => onSelectChat(id)}
        />
        <ChatRowMenu
          chat={chat}
          title={title}
          archived={isArchive}
          onArchive={() => toggleArchive(id)}
          onPin={onTogglePin}
          muteOptions={muteOptions}
          onMute={onSetMuteDuration}
          onDelete={onDeleteChat}
        />
      </li>
    );
  }

  function renderRequest(request) {
    const sender = request.fromUser || {};
    const title = sender.username || "Unknown";
    const active = String(request.chatId || "") === String(selectedChatId || "");
    return (
      <li key={request.id} className={`d-flex rounded-3 border ${active ? "bg-body-secondary border-secondary" : "border-secondary-subtle"}`}>
        <ConversationButton
          active={active}
          title={title}
          avatar={<ChatAvatar apiBase={API_BASE} name={title} url={sender.avatarUrl} />}
          badges={["Message request"]}
          preview={String(request.lastMessageText || "Message request").trim()}
          time={formatTime?.(request.lastMessageAt || request.updatedAt || request.createdAt)}
          onClick={() => onSelectRequest?.(request)}
        />
      </li>
    );
  }

  const rows = isChats || isArchive ? visibleChats.map(renderChat) : requests.map(renderRequest);
  const emptyLabel = isChats ? "No results" : isArchive ? "No archived chats" : "No message requests";

  return (
    <section aria-label="Chat sidebar" className="d-flex flex-column h-100 gap-2 bg-body border rounded-3 p-2">
      <ChatSidebarHeader mode={sidebarMode} onModeChange={setSidebarMode} requestCount={requests.length} />
      {!isChats && <ChatModeToggle mode={sidebarMode} onModeChange={setSidebarMode} />}

      {isChats && (
        <form role="search" aria-label="Find conversations or users" onSubmit={onSearch}>
          <input
            type="search"
            className="form-control form-control-sm"
            aria-label="Search conversations or search by username or email"
            placeholder="Search username/email..."
            value={query}
            onChange={onQueryChange}
          />
        </form>
      )}
      {isChats && (
        <button
          type="button"
          className={submitClass}
          aria-haspopup="dialog"
          onClick={onToggleGroupForm}
        >
          Create Group
        </button>
      )}
      {isChats && showGroupForm && (
        <CreateGroupDialog
          error={groupError}
          onClose={onToggleGroupForm}
          onSubmit={createGroup}
          name={groupName}
          onNameChange={onGroupNameChange}
          search={groupSearch}
          onSearchChange={setGroupSearch}
          friends={filteredFriends}
          members={groupMembers}
          onToggleMember={onToggleGroupMember}
          apiBase={API_BASE}
          submitClass={submitClass}
        />
      )}

      <div ref={list} tabIndex={-1} aria-label="Conversation list" role="region" className="flex-grow-1 overflow-auto p-1">
        {isChats && results.length > 0 && (
          <div className="list-group mb-2" aria-label="Matching users">
            {results.map((user) => (
              <button
                key={user.id}
                type="button"
                className="list-group-item list-group-item-action text-wrap text-break px-2"
                onClick={() => onStartChatWith(user.id)}
              >
                <span className="d-block fw-semibold">{user.username}</span>
                <span className="d-block text-body-secondary small">{user.email}</span>
              </button>
            ))}
          </div>
        )}
        {rows.length > 0 ? (
          <ul className="list-unstyled d-flex flex-column gap-1 mb-0">{rows}</ul>
        ) : (
          <p role="status" className="text-body-secondary small py-3 mb-0 text-center">
            {isChats && loadingChats ? "Loading chats…" : emptyLabel}
          </p>
        )}
      </div>
    </section>
  );
}
