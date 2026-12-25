import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../store/AuthContext";
import { friendsApi } from "../api/friends.api";
import { chatsApi } from "../../../api/chats.api";
import { usersApi } from "../../../api/users.api";
import { API_BASE } from "../../../shared/api/http.js";
import { socket } from "../../../shared/realtime/socket.js";
import chatBubbleIcon from "../../../assets/icons/friends-icons/chat-bubble.png";
import vertiMoreIcon from "../../../assets/icons/friends-icons/verti-more.png";
import friendsIcon from "../../../assets/icons/friends-icons/friends.png";
import searchIcon from "../../../assets/icons/friends-icons/search.png";
import addFriendIcon from "../../../assets/icons/friends-icons/add-friend.png";
import pendingIcon from "../../../assets/icons/friends-icons/pending.png";
import peopleWavingIcon from "../../../assets/icons/friends-icons/people-waving.png";
import emptyMailIcon from "../../../assets/icons/friends-icons/empty-mail.png";
import { useDarkMode } from "../../../shared/ui/theme";
import NotificationAvatar from "../../notifications/components/NotificationAvatar";

const SEARCH_LIMIT = 8;

function avatarUrl(url) {
  return !url || /^https?:\/\//.test(url) ? url : API_BASE + url;
}

function usernameOf(person) {
  return String(person.username || "").replace(/^@+/, "");
}

function nameOf(person) {
  return person.displayName || person.name || usernameOf(person) || "User";
}

function Loading({ children }) {
  return (
    <div
      role="status"
      className="d-flex justify-content-center align-items-center gap-2 py-3 small text-body-secondary"
    >
      <span className="spinner-border spinner-border-sm" aria-hidden="true" />
      {children}
    </div>
  );
}

function SearchField({ label, value, onChange }) {
  return (
    <div className="input-group mb-3">
      <span className="input-group-text bg-light">
        <img src={searchIcon} width="16" height="16" alt="" />
      </span>
      <input
        type="search"
        className="form-control"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function EmptyList({ icon, children }) {
  return (
    <div className="text-center text-body-secondary py-4">
      <img
        src={icon}
        width="96"
        height="96"
        alt=""
        className="object-fit-contain bg-light rounded-circle p-2 mb-3 mx-auto"
      />
      <p className="small mb-0">{children}</p>
    </div>
  );
}

function ProfilePreview({ person, previewing, count, onBack, onProfile, primary }) {
  const name = nameOf(person);
  const online = person.isOnline ?? !previewing;
  const joined = person.createdAt
    ? new Date(person.createdAt).toLocaleString("en-US", { month: "short", year: "numeric" })
    : "\u2014";
  return (
    <section
      className="card bg-body shadow-none rounded-4 text-center text-break"
      aria-label="Profile preview"
    >
      <div className="card-body">
        {previewing && (
          <button
            type="button"
            className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary mb-3 d-block"
            onClick={onBack}
          >
            Back
          </button>
        )}
        {person.avatarUrl ? (
          <img
            src={avatarUrl(person.avatarUrl)}
            width="88"
            height="88"
            className="rounded-circle object-fit-cover mx-auto"
            alt=""
          />
        ) : (
          <svg
            width="88"
            height="88"
            className="rounded-circle mx-auto bg-body-secondary fs-2 fw-semibold"
            aria-hidden="true"
          >
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              dominantBaseline="central"
              fill="currentColor"
            >
              {name.charAt(0).toUpperCase()}
            </text>
          </svg>
        )}
        <h2 className="h5 fw-semibold mt-3 mb-1">{name}</h2>
        <div className="small text-body-secondary">@{usernameOf(person) || "user"}</div>
        <p className="small mt-3 mb-3">{person.bio || "No bio yet."}</p>
        <dl className="border-top pt-3 small d-flex justify-content-around gap-2 flex-wrap">
          {Object.entries({
            Friends: Number.isFinite(person.friendsCount) ? person.friendsCount : count,
            Joined: joined,
            Status: online ? "Online" : "Offline",
          }).map(([label, value]) => (
            <div key={label}>
              <dt className="fw-normal text-body-secondary">{label}</dt>
              <dd className="fw-semibold mb-0">{value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          className={primary + " w-100"}
          onClick={() => onProfile(person)}
          disabled={!usernameOf(person)}
        >
          View Full Profile
        </button>
      </div>
    </section>
  );
}

function FriendRow({ friend, selected, busy, onSelect, onProfile, onMessage, onConfirm }) {
  const toggle = useRef(null);
  const name = friend.username || nameOf(friend);
  return (
    <li
      className={`list-group-item d-flex align-items-center gap-1 px-0 ${selected ? "bg-body-tertiary" : ""}`}
    >
      <button
        type="button"
        className="btn focus-ring focus-ring-secondary d-flex align-items-center text-body flex-grow-1 col-1 justify-content-start text-start gap-2 p-1"
        aria-pressed={selected}
        onClick={() => onSelect(selected ? null : friend.id)}
      >
        <span className="position-relative flex-shrink-0">
          <NotificationAvatar name={name} src={avatarUrl(friend.avatarUrl)} />
          {friend.isOnline && (
            <span className="position-absolute bottom-0 end-0 p-1 text-bg-dark border border-light rounded-circle">
              <span className="visually-hidden">Online</span>
            </span>
          )}
        </span>
        <span className="text-truncate" title={name}>
          {name}
        </span>
      </button>
      <button
        type="button"
        className="btn btn-light p-2 rounded-circle"
        aria-label={"Message " + name}
        disabled={busy}
        onClick={() => onMessage(friend.id)}
      >
        {busy ? (
          <span className="spinner-border spinner-border-sm" />
        ) : (
          <img src={chatBubbleIcon} width="18" height="18" alt="" />
        )}
      </button>
      <div className="dropdown">
        <button
          type="button"
          ref={toggle}
          className="btn btn-light p-2 rounded-circle"
          aria-label={"More options for " + name}
          data-bs-toggle="dropdown"
          aria-expanded="false"
          disabled={busy}
        >
          <img src={vertiMoreIcon} width="18" height="18" alt="" />
        </button>
        <ul className="dropdown-menu dropdown-menu-end shadow-sm">
          <li>
            <button
              type="button"
              className="dropdown-item"
              disabled={!friend.username}
              onClick={() => onProfile(friend)}
            >
              View Profile
            </button>
          </li>
          {["Unfriend", "Block"].map((action) => (
            <li key={action}>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => onConfirm({ action, friend, trigger: toggle.current })}
              >
                {action}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

function ConfirmAction({ confirmation, onCancel, onConfirm }) {
  const dialog = useRef(null);
  const { action, friend, trigger } = confirmation;
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => {
      element.close();
      if (trigger?.disabled) document.getElementById("friend-list")?.focus();
      else trigger?.focus();
    };
  }, [trigger]);
  return (
    <dialog
      className="bg-body text-body p-0 border rounded-4 shadow col-11 col-sm-8 col-lg-5 col-xl-4"
      ref={dialog}
      aria-labelledby="confirm-title"
      onCancel={onCancel}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="p-3 p-sm-4">
        <div className="d-flex gap-3 align-items-start">
          <h2 id="confirm-title" className="h5 text-break">
            {action} {friend.username}?
          </h2>
          <button
            type="button"
            className="btn-close ms-auto flex-shrink-0"
            aria-label="Close"
            onClick={onCancel}
          />
        </div>
        <p className="text-body-secondary">
          {action === "Block"
            ? "This user will no longer be able to interact with you."
            : "You'll be removed from each other's friends list."}
        </p>
        <div className="d-flex flex-wrap gap-2 justify-content-end">
          <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-dark border-secondary"
            onClick={() => onConfirm(action === "Block" ? "block" : "remove", friend.id)}
          >
            {action}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function RelationshipRow({
  person,
  status = person.relationship,
  sent = false,
  busy,
  onProfile,
  onAction,
  primary,
  secondary,
}) {
  const name = nameOf(person);
  function button(action, label, classes) {
    return (
      <button
        type="button"
        className={classes + " d-inline-flex align-items-center gap-2"}
        disabled={busy}
        onClick={() => onAction(action, person.id)}
      >
        {action === "request" && (
          <img
            width="18"
            height="18"
            className="bg-white rounded-circle"
            src={addFriendIcon}
            alt=""
          />
        )}
        {label}
      </button>
    );
  }
  let actions;
  switch (status) {
    case "friends":
    case "blocked":
      actions = (
        <span className="badge text-bg-secondary rounded-pill">
          {status === "friends" ? "Friends" : "Blocked"}
        </span>
      );
      break;
    case "pending_outgoing":
      actions = (
        <>
          <span className="badge rounded-pill bg-body-secondary text-body">
            <img
              src={pendingIcon}
              className="d-inline-block bg-white rounded-circle me-1"
              width="16"
              height="16"
              alt=""
            />
            Pending
          </span>
          {sent && button("cancel", "Cancel", secondary)}
        </>
      );
      break;
    case "pending_incoming":
      actions = (
        <>
          {button("accept", "Accept", primary)}
          {button("reject", "Decline", secondary)}
        </>
      );
      break;
    default:
      actions = button("request", "Add Friend", primary);
  }
  return (
    <li className="list-group-item px-0 py-3">
      <button
        className="btn focus-ring focus-ring-secondary d-flex align-items-center w-100 p-1 justify-content-start text-start text-body gap-2"
        type="button"
        disabled={!person.username}
        onClick={() => onProfile(person)}
      >
        <NotificationAvatar name={name} src={avatarUrl(person.avatarUrl)} />
        <span className="text-truncate lh-sm text-start">
          <span className="d-block text-truncate" title={name}>
            {name}
          </span>
          <span className="d-block text-truncate fw-normal text-body-secondary small">
            @{usernameOf(person) || "user"}
          </span>
          <span className="d-flex align-items-center fw-normal small mt-1">
            <img
              src={friendsIcon}
              className="d-inline-block bg-white rounded-circle me-1"
              width="16"
              height="16"
              alt=""
            />
            {person.mutualFriendsCount ?? 0} mutual friends
          </span>
        </span>
      </button>
      <div className="d-flex flex-wrap align-items-center gap-2 mt-2">
        {actions}
        {busy && (
          <span className="spinner-border spinner-border-sm" role="status">
            <span className="visually-hidden">Updating</span>
          </span>
        )}
      </div>
    </li>
  );
}
export default function Friends() {
  const { accessToken, user } = useAuth();
  const navigate = useNavigate();
  const isDark = useDarkMode();
  const primary = isDark ? "btn btn-light" : "btn btn-dark";
  const secondary = isDark
    ? "btn btn-outline-light border-light"
    : "btn btn-outline-dark border-dark";
  const [list, setList] = useState(null);
  const { friends = [], pendingIncoming = [], pendingOutgoing = [] } = list || {};
  const [friendsQuery, setFriendsQuery] = useState("");
  const [activeTab, setActiveTab] = useState("requests");
  const [query, setQuery] = useState("");
  const [searchPage, setSearchPage] = useState(1);
  const [results, setResults] = useState(null);
  const [err, setErr] = useState("");
  const [selectedFriendId, setSelectedFriendId] = useState(null);
  const [previewUserData, setPreviewUserData] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [pending, setPending] = useState(new Set());
  const requests = useRef(new Set());
  const searchVersion = useRef(0);
  const listVersion = useRef(0);

  const loadList = useCallback(async () => {
    const version = ++listVersion.current;
    try {
      const data = await friendsApi.list(accessToken);
      if (version === listVersion.current) setList(data);
    } catch (e) {
      if (version === listVersion.current) setErr(e.message);
    }
  }, [accessToken]);

  useEffect(() => {
    if (accessToken) loadList();
  }, [accessToken, loadList]);

  const fetchSearch = useCallback(async () => {
    if (!query.trim()) return;
    const version = ++searchVersion.current;
    try {
      const data = await usersApi.search(accessToken, query, searchPage, SEARCH_LIMIT);
      if (version === searchVersion.current) setResults(data);
    } catch (e) {
      if (version === searchVersion.current) setErr(e.message);
    }
  }, [accessToken, query, searchPage]);

  useEffect(() => {
    if (!accessToken || !query.trim()) return;
    const timer = setTimeout(fetchSearch, 300);
    return () => {
      clearTimeout(timer);
    };
  }, [accessToken, fetchSearch, query]);

  const refresh = useCallback(async () => {
    const version = searchVersion.current;
    await loadList();
    if (version === searchVersion.current) await fetchSearch();
  }, [loadList, fetchSearch]);

  useEffect(() => {
    if (!accessToken) return;
    socket.on("friends:request", refresh);
    socket.on("friends:accepted", refresh);
    return () => {
      socket.off("friends:request", refresh);
      socket.off("friends:accepted", refresh);
    };
  }, [accessToken, refresh]);

  useEffect(() => {
    if (!accessToken) return;
    const handlePresence = ({ userId, isOnline }) => {
      if (!userId) return;
      const update = (person) =>
        person && String(person.id) === String(userId)
          ? { ...person, isOnline: !!isOnline }
          : person;
      setList(
        (prev) =>
          prev && { ...prev, friends: prev.friends.map((x) => ({ ...x, user: update(x.user) })) },
      );
      setPreviewUserData(update);
    };
    socket.on("presence:update", handlePresence);
    return () => {
      socket.off("presence:update", handlePresence);
    };
  }, [accessToken]);

  function selectFriend(id) {
    setSelectedFriendId(id);
    setPreviewUserData(null);
  }

  async function perform(action, userId) {
    if (!userId || requests.current.has(userId)) return;
    requests.current.add(userId);
    setPending(new Set(requests.current));
    setErr("");
    setConfirmation(null);
    try {
      if (action === "message") {
        const { chatId } = await chatsApi.createDirect(accessToken, userId);
        navigate(chatId ? `/app/chats/${chatId}` : "/app/chats");
        return;
      }
      await friendsApi[action](accessToken, userId);
      if ((action === "block" || action === "remove") && selectedFriendId === userId)
        selectFriend(null);
      await refresh();
    } catch (e) {
      setErr(e.message);
    } finally {
      requests.current.delete(userId);
      setPending(new Set(requests.current));
    }
  }

  function showProfile(person) {
    const username = usernameOf(person);
    if (username) navigate(`/app/profile/${username}`);
  }

  const selected = friends.find((x) => x.user?.id === selectedFriendId)?.user;
  const username = usernameOf(selected || {});
  useEffect(() => {
    if (!username || !accessToken) return;
    let cancelled = false;
    usersApi
      .getByUsername(accessToken, username)
      .then((data) => {
        if (!cancelled) setPreviewUserData(data?.user || null);
      })
      .catch(() => {
        if (!cancelled) setPreviewUserData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, username]);

  const filteredFriends = friends.filter((x) =>
    String(x.user?.username || x.user?.email || "")
      .toLowerCase()
      .includes(friendsQuery.trim().toLowerCase()),
  );
  const searchResults = results?.users || [];
  const searchTotal = Number.isFinite(results?.total) ? results.total : searchResults.length;
  const searchTotalPages = Math.max(1, Math.ceil(searchTotal / SEARCH_LIMIT));
  const clampedSearchPage = Math.min(searchPage, searchTotalPages);
  const searchPageButtons = useMemo(() => {
    if (searchTotalPages <= 5) {
      return Array.from({ length: searchTotalPages }).map((_, idx) => idx + 1);
    }
    const pages = [];
    let start = Math.max(2, clampedSearchPage - 2);
    let end = Math.min(searchTotalPages - 1, clampedSearchPage + 2);
    if (clampedSearchPage <= 3) {
      start = 2;
      end = 5;
    } else if (clampedSearchPage >= searchTotalPages - 2) {
      start = searchTotalPages - 4;
      end = searchTotalPages - 1;
    }
    pages.push(1);
    if (start > 2) pages.push("ellipsis-left");
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (end < searchTotalPages - 1) pages.push("ellipsis-right");
    pages.push(searchTotalPages);
    return pages;
  }, [searchTotalPages, clampedSearchPage]);
  function changeSearch(value, page = 1) {
    searchVersion.current++;
    setQuery(value);
    setSearchPage(page);
    setResults(null);
    setErr("");
  }
  function renderPerson(person, status, sent = false) {
    return (
      <RelationshipRow
        key={person.id}
        person={person}
        status={status}
        sent={sent}
        busy={pending.has(person.id)}
        onProfile={showProfile}
        onAction={perform}
        primary={primary}
        secondary={secondary}
      />
    );
  }

  return (
    <div className="container-fluid py-4 px-2 px-sm-3 px-xl-4 text-body">
      <h1 className="h3 fw-bold mb-3">Friends</h1>
      {err && (
        <div
          role="alert"
          className="alert alert-secondary d-flex flex-wrap align-items-center gap-2 text-break"
        >
          {err}
          <button
            type="button"
            className={secondary + " ms-auto"}
            onClick={() => {
              setErr("");
              refresh();
            }}
          >
            Refresh
          </button>
        </div>
      )}
      {!list && !err && <Loading>Loading friends</Loading>}
      {list && (
        <div className="row g-3 align-items-start">
          <div className="col-12 col-xl-3">
            <ProfilePreview
              person={selected ? previewUserData || selected : user || {}}
              previewing={!!selected}
              count={friends.length}
              onBack={() => selectFriend(null)}
              onProfile={showProfile}
              primary={primary}
            />
          </div>
          <section className="col-12 col-md-6 col-xl-5" aria-labelledby="friend-list">
            <div className="card bg-body shadow-none rounded-4">
              <div className="card-body">
                <h2 className="h5 fw-semibold mb-3" id="friend-list" tabIndex={-1}>
                  Your Friends
                </h2>
                <SearchField
                  label="Search friends..."
                  value={friendsQuery}
                  onChange={setFriendsQuery}
                />
                {!filteredFriends.length ? (
                  <EmptyList icon={peopleWavingIcon}>
                    {friendsQuery.trim()
                      ? "No matching friends."
                      : "Start connecting by adding people you know."}
                  </EmptyList>
                ) : (
                  <ul className="list-group list-group-flush">
                    {filteredFriends.map(({ friendshipId, user: friend }) => (
                      <FriendRow
                        key={friendshipId}
                        friend={friend}
                        selected={selectedFriendId === friend.id}
                        busy={pending.has(friend.id)}
                        onSelect={selectFriend}
                        onProfile={showProfile}
                        onMessage={(id) => perform("message", id)}
                        onConfirm={setConfirmation}
                      />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
          <section className="col-12 col-md-6 col-xl-4" aria-label="Friend requests and search">
            <div className="card bg-body shadow-none rounded-4">
              <div className="card-body">
                <div
                  className="nav nav-underline gap-3 mb-3 border-bottom"
                  role="group"
                  aria-label="Friends tabs"
                >
                  {[
                    ["requests", "Friend Requests"],
                    ["add", "Add Friends"],
                  ].map(([key, name]) => (
                    <button
                      type="button"
                      className={`nav-link text-body small focus-ring focus-ring-secondary ${key === activeTab ? "active" : ""}`}
                      key={key}
                      aria-pressed={key === activeTab}
                      onClick={() => setActiveTab(key)}
                    >
                      {name}
                      {key === "requests" && (
                        <span className="badge text-bg-secondary rounded-pill ms-1">
                          {pendingIncoming.length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {activeTab === "requests" ? (
                  pendingIncoming.length ? (
                    <ul className="list-group list-group-flush">
                      {pendingIncoming.map((x) => renderPerson(x.user, "pending_incoming"))}
                    </ul>
                  ) : (
                    <EmptyList icon={emptyMailIcon}>
                      When someone sends you a request, it will appear here.
                    </EmptyList>
                  )
                ) : (
                  <>
                    <SearchField
                      label="Search users by their username"
                      value={query}
                      onChange={changeSearch}
                    />
                    {query.trim() && !results && !err ? (
                      <Loading>Searching users</Loading>
                    ) : !searchResults.length ? (
                      <p className="small text-body-secondary">No results yet.</p>
                    ) : (
                      <>
                        <ul className="list-group list-group-flush">
                          {searchResults.map((person) => renderPerson(person))}
                        </ul>
                        {searchTotalPages > 1 && (
                          <nav
                            aria-label="Search pages"
                            className="d-flex flex-wrap justify-content-center align-items-center gap-1 mt-2"
                          >
                            <button
                              type="button"
                              className={secondary + " btn-sm p-2"}
                              disabled={clampedSearchPage === 1}
                              onClick={() => changeSearch(query, clampedSearchPage - 1)}
                            >
                              Prev
                            </button>
                            {searchPageButtons.map((item) =>
                              typeof item === "number" ? (
                                <button
                                  type="button"
                                  key={item}
                                  className={
                                    (item === clampedSearchPage ? primary : secondary) +
                                    " btn-sm p-2"
                                  }
                                  aria-current={item === clampedSearchPage ? "page" : undefined}
                                  disabled={item === clampedSearchPage}
                                  onClick={() => changeSearch(query, item)}
                                >
                                  {item}
                                </button>
                              ) : (
                                <span key={item}>&hellip;</span>
                              ),
                            )}
                            <button
                              type="button"
                              className={secondary + " btn-sm p-2"}
                              disabled={clampedSearchPage === searchTotalPages}
                              onClick={() => changeSearch(query, clampedSearchPage + 1)}
                            >
                              Next
                            </button>
                          </nav>
                        )}
                      </>
                    )}
                    <h2 className="h6 fw-semibold mt-4">Requests (sent)</h2>
                    {pendingOutgoing.length ? (
                      <ul className="list-group list-group-flush">
                        {pendingOutgoing.map((x) => renderPerson(x.user, "pending_outgoing", true))}
                      </ul>
                    ) : (
                      <p className="small text-body-secondary">No outgoing requests.</p>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
      {confirmation && (
        <ConfirmAction
          confirmation={confirmation}
          onCancel={() => setConfirmation(null)}
          onConfirm={perform}
        />
      )}
    </div>
  );
}
