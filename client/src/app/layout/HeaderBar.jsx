import { useDarkMode, toggleTheme } from "../../shared/ui/theme";
import { Link, matchPath, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../store/AuthContext";
import { useCall } from "../../features/calls/store/CallContext.jsx";
import { usersApi } from "../../api/users.api";
import NotificationsList from "../../features/notifications/components/NotificationsList.jsx";
import {
  formatNotificationTime,
  getNotificationMessage,
  resolveAvatarUrl,
  useNotificationsDropdownData,
} from "../../features/notifications/hooks/useNotificationsDropdownData.js";
import searchIcon from "../../assets/icons/friends-icons/search.png";
import notificationBellIcon from "../../assets/icons/Header-icons/notification-bell.png";
import sunIcon from "../../assets/icons/Header-icons/sun.png";
import moonIcon from "../../assets/icons/Header-icons/moon.png";
import NotificationAvatar from "../../features/notifications/components/NotificationAvatar";

const pageTitles = [
  { pattern: "/app", title: "Home" },
  { pattern: "/app/chats/*", title: "Messenger" },
  { pattern: "/app/map", title: "Map" },
  { pattern: "/app/friends", title: "Friends" },
  { pattern: "/app/search", title: "Search" },
  { pattern: "/app/profile/*", title: "Profile" },
  { pattern: "/app/notifications", title: "Notifications" },
  { pattern: "/app/settings", title: "Settings" },
];

const RECENT_USER_SEARCH_KEY = "linqly.header.recentUserSearches";
const RECENT_USER_SEARCH_LIMIT = 4;

function normalizeSearchUser(raw) {
  if (!raw) return null;
  const id = raw.id || raw._id;
  if (!id) return null;
  const username = raw.username ? String(raw.username).replace(/^@+/, "") : "";
  return {
    id,
    username,
    displayName: raw.displayName || raw.name || raw.username || "User",
    avatarUrl: raw.avatarUrl || "",
    isFriend: raw.isFriend === true || raw.relationship === "friends",
    mutualFriendsCount: Number.isFinite(raw.mutualFriendsCount) ? raw.mutualFriendsCount : 0,
  };
}

function loadRecentSearchesFromStorage() {
  try {
    const raw = localStorage.getItem(RECENT_USER_SEARCH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => normalizeSearchUser(x))
      .filter(Boolean)
      .slice(0, RECENT_USER_SEARCH_LIMIT);
  } catch {
    return [];
  }
}

export default function HeaderBar({ onLogout }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const { user, accessToken } = useAuth();
  const { joinGroupCall } = useCall();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [recentSearches, setRecentSearches] = useState(loadRecentSearchesFromStorage);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const isDarkToggle = useDarkMode();
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [soundSilenceNotice, setSoundSilenceNotice] = useState("");
  const searchWrapRef = useRef(null);
  const bellRef = useRef(null);
  const notificationsWrapRef = useRef(null);
  const requestIdRef = useRef(0);
  const {
    loadStatus,
    visibleNotifications,
    hasMoreNotifications,
    unreadCount,
    notificationActionLoadingIds,
    bannerNotification,
    isBannerVisible,
    dismissBanner,
    dismissNotification,
    handleNotificationRowClick,
    handleJoinGroupCallFromNotification,
    handleFriendRequestAction,
    handleHangoutJoinRequestAction,
  } = useNotificationsDropdownData({
    accessToken,
    nav,
    joinGroupCall,
    limit: 8,
    enableBanner: true,
    onInteraction: () => setIsNotificationsOpen(false),
  });

  const title = useMemo(() => {
    for (const entry of pageTitles) {
      if (matchPath(entry.pattern, pathname)) return entry.title;
    }
    return "Home";
  }, [pathname]);

  const addRecentSearch = (rawUser) => {
    const normalized = normalizeSearchUser(rawUser);
    if (!normalized) return;
    setRecentSearches((prev) => {
      const deduped = prev.filter((x) => String(x.id) !== String(normalized.id));
      const next = [normalized, ...deduped].slice(0, RECENT_USER_SEARCH_LIMIT);
      localStorage.setItem(RECENT_USER_SEARCH_KEY, JSON.stringify(next));
      return next;
    });
  };

  const removeRecentSearch = (userId) => {
    setRecentSearches((prev) => {
      const next = prev.filter((x) => String(x.id) !== String(userId));
      localStorage.setItem(RECENT_USER_SEARCH_KEY, JSON.stringify(next));
      if (highlightedIndex >= next.length) {
        setHighlightedIndex(next.length - 1);
      }
      return next;
    });
  };

  const selectUser = (rawUser) => {
    const normalized = normalizeSearchUser(rawUser);
    if (!normalized) return;
    addRecentSearch(normalized);
    setSearchQuery(normalized.displayName);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    if (!normalized.username) return;
    nav(`/app/profile/${encodeURIComponent(normalized.username)}`);
  };

  useEffect(() => {
    function handleOutsideClick(event) {
      const target = event.target;
      const isSearchClick = !!searchWrapRef.current?.contains(target);
      const isNotificationClick = !!notificationsWrapRef.current?.contains(target);
      if (!isSearchClick) {
        setIsDropdownOpen(false);
        setHighlightedIndex(-1);
      }
      if (!isNotificationClick) {
        setIsNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    let hideTimer = null;
    const onSoundSilenced = (event) => {
      const message =
        event?.detail?.message || "Notifications silenced temporarily (too many messages).";
      setSoundSilenceNotice(message);
      if (hideTimer) {
        window.clearTimeout(hideTimer);
      }
      hideTimer = window.setTimeout(() => {
        setSoundSilenceNotice("");
        hideTimer = null;
      }, 3500);
    };
    window.addEventListener("message-sound:silenced", onSoundSilenced);
    return () => {
      window.removeEventListener("message-sound:silenced", onSoundSilenced);
      if (hideTimer) {
        window.clearTimeout(hideTimer);
      }
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    const query = searchQuery.trim();
    if (!query) {
      requestIdRef.current += 1;
      return;
    }
    const nextRequestId = requestIdRef.current + 1;
    requestIdRef.current = nextRequestId;
    const timer = setTimeout(async () => {
      try {
        const data = await usersApi.search(accessToken, query, 1, 8);
        if (requestIdRef.current !== nextRequestId) return;
        const users = Array.isArray(data?.users) ? data.users : [];
        const normalizedUsers = users.map((u) => normalizeSearchUser(u)).filter(Boolean);
        const selfNormalized = normalizeSearchUser(user);
        const queryLower = query.toLowerCase();
        const selfMatches =
          selfNormalized &&
          (selfNormalized.displayName.toLowerCase().includes(queryLower) ||
            selfNormalized.username.toLowerCase().includes(queryLower));
        const hasSelfAlready =
          selfNormalized && normalizedUsers.some((u) => String(u.id) === String(selfNormalized.id));
        if (selfNormalized && selfMatches && !hasSelfAlready) {
          normalizedUsers.unshift(selfNormalized);
        }
        setSearchResults(normalizedUsers);
        setHighlightedIndex(-1);
      } catch {
        if (requestIdRef.current !== nextRequestId) return;
        setSearchResults([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [accessToken, searchQuery, user]);

  const dropdownItems = searchQuery.trim() ? searchResults : recentSearches;
  const showRecentHeader = !searchQuery.trim();

  const submitSearch = () => {
    const query = String(searchQuery || "").trim();
    if (!query) return;
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
    nav(`/app/search?query=${encodeURIComponent(query)}`);
  };

  const handleSearchKeyDown = (e) => {
    const itemCount = dropdownItems.length;
    if (e.key === "Escape") {
      setIsDropdownOpen(false);
      setHighlightedIndex(-1);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (searchQuery.trim()) {
        submitSearch();
        return;
      }
      if (!isDropdownOpen || itemCount === 0) return;
      if (highlightedIndex < 0 || highlightedIndex >= itemCount) return;
      selectUser(dropdownItems[highlightedIndex]);
      return;
    }
    if (!isDropdownOpen || itemCount === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % itemCount);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? itemCount - 1 : prev - 1));
      return;
    }
  };

  const toggleNotifications = () => {
    setIsNotificationsOpen((prev) => !prev);
    setIsDropdownOpen(false);
    setHighlightedIndex(-1);
  };

  const bannerActorName =
    bannerNotification?.actor?.displayName || bannerNotification?.actor?.username || "User";
  const bannerAvatarUrl = resolveAvatarUrl(bannerNotification?.actor?.avatarUrl || "");
  const bannerMessage = bannerNotification ? getNotificationMessage(bannerNotification) : "";
  const bannerTimestamp = bannerNotification
    ? formatNotificationTime(bannerNotification.createdAt)
    : "";
  const avatarLetter = (user?.username || "?").slice(0, 1).toUpperCase();
  const userAvatarUrl = resolveAvatarUrl(user?.avatarUrl || "");
  return (
    <header className="sticky-top bg-body border-bottom flex-shrink-0">
      <div className="d-flex align-items-center gap-1 gap-sm-3 px-2 px-lg-4 py-3">
        <button
          type="button"
          className="btn border border-secondary text-body focus-ring focus-ring-secondary d-lg-none p-1"
          aria-label="Open navigation"
          aria-controls="navigation"
          data-bs-toggle="offcanvas"
          data-bs-target="#navigation"
        >
          <span className="fs-5 lh-1" aria-hidden="true">
            &#9776;
          </span>
        </button>
        <div className="d-none d-md-block flex-shrink-0 me-auto">
          <div className="h5 mb-0 fw-semibold">{title}</div>
          <div className="text-body-secondary small">Linqly workspace</div>
        </div>

        <div
          className="col-1 flex-grow-1 col-md-5 flex-md-grow-0 mx-md-auto"
          ref={searchWrapRef}
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
              setIsDropdownOpen(false);
            }
          }}
        >
          <div className="input-group flex-nowrap">
            <button
              type="button"
              className="btn btn-light border px-1 px-sm-2"
              aria-label="Search users"
              onClick={submitSearch}
            >
              <img src={searchIcon} alt="" width="18" height="18" />
            </button>
            <input
              type="text"
              className="form-control px-1 px-sm-2"
              aria-label="Search User"
              aria-haspopup="dialog"
              aria-controls={isDropdownOpen ? "user-results" : undefined}
              placeholder="Search User"
              value={searchQuery}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={(e) => {
                const nextQuery = e.target.value;
                setSearchQuery(nextQuery);
                if (!nextQuery.trim()) {
                  setSearchResults([]);
                  setHighlightedIndex(-1);
                }
                setIsDropdownOpen(true);
              }}
              onKeyDown={handleSearchKeyDown}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn border border-secondary text-body focus-ring focus-ring-secondary px-1 px-sm-2"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery("");
                  setSearchResults([]);
                  setIsDropdownOpen(true);
                  setHighlightedIndex(-1);
                }}
              >
                x
              </button>
            )}
          </div>
          {isDropdownOpen && (
            <div className="position-fixed top-0 bottom-0 start-0 end-0 mt-5 pt-5 px-2 pb-2 pe-none z-3">
              <div
                id="user-results"
                role="dialog"
                aria-label="User suggestions"
                className="col-12 col-md-6 col-xl-5 mx-auto bg-body border rounded-3 shadow overflow-y-auto mh-100 pe-auto p-2"
              >
                {showRecentHeader && (
                  <div className="small text-body-secondary px-2">Recent searches</div>
                )}
                {dropdownItems.length === 0 ? (
                  <div className="p-2">
                    {showRecentHeader ? "No recent searches." : "No users found."}
                  </div>
                ) : (
                  <div className="list-group">
                    {dropdownItems.map((item, idx) => {
                      const isActive = idx === highlightedIndex;
                      const avatarUrl = resolveAvatarUrl(item.avatarUrl);
                      const isSelf = String(item.id) === String(user?.id || user?._id || "");
                      const usernameText = item.username ? `@${item.username}` : "";
                      const secondaryText = isSelf
                        ? usernameText || "You"
                        : item.isFriend
                          ? "Friend"
                          : `${item.mutualFriendsCount} mutuals`;
                      return (
                        <div key={item.id} className="d-flex align-items-center">
                          <button
                            type="button"
                            className={`list-group-item list-group-item-action border-0 rounded d-flex align-items-center gap-2 overflow-hidden ${isActive ? "bg-body-secondary" : ""}`}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => selectUser(item)}
                          >
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt=""
                                width="32"
                                height="32"
                                className="rounded-circle object-fit-cover"
                              />
                            ) : (
                              <span className="badge rounded-circle text-bg-secondary p-2">
                                {String(item.displayName || "?")
                                  .charAt(0)
                                  .toUpperCase()}
                              </span>
                            )}
                            <span className="text-truncate">
                              <span className="d-block fw-semibold text-truncate">
                                {item.displayName}
                              </span>
                              <span className="d-block small text-body-secondary text-truncate">
                                {secondaryText}
                              </span>
                            </span>
                          </button>
                          {showRecentHeader && (
                            <button
                              type="button"
                              className="btn-close mx-2 flex-shrink-0"
                              aria-label="Remove from recent searches"
                              onClick={() => removeRecentSearch(item.id)}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="d-flex align-items-center gap-1 gap-sm-3">
          <button
            type="button"
            className={`btn rounded-circle p-1 p-sm-2 ${isDarkToggle ? "btn-dark border-secondary" : "btn-light"}`}
            aria-label="Toggle monochrome theme"
            title="Monochrome mode"
            aria-pressed={isDarkToggle}
            onClick={toggleTheme}
          >
            <img src={isDarkToggle ? moonIcon : sunIcon} width="22" height="22" alt="" />
          </button>

          <div
            ref={notificationsWrapRef}
            onKeyDown={(event) => {
              if (event.key === "Escape" && isNotificationsOpen) {
                setIsNotificationsOpen(false);
                bellRef.current?.focus();
              }
            }}
            onBlur={(event) => {
              if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
                setIsNotificationsOpen(false);
              }
            }}
          >
            <button
              ref={bellRef}
              type="button"
              className="btn btn-light position-relative rounded-circle p-1 p-sm-2 me-2"
              aria-label="Notifications"
              aria-expanded={isNotificationsOpen}
              aria-describedby={unreadCount ? "notification-count" : undefined}
              aria-controls={isNotificationsOpen ? "notification-panel" : undefined}
              onClick={toggleNotifications}
            >
              <img src={notificationBellIcon} alt="" width="22" height="22" />
              {unreadCount > 0 && (
                <span
                  id="notification-count"
                  className="position-absolute top-0 start-100 translate-middle badge rounded-pill text-bg-dark border border-light"
                >
                  {unreadCount}
                  <span className="visually-hidden"> unread notifications</span>
                </span>
              )}
            </button>

            {isNotificationsOpen && (
              <div className="position-fixed top-0 bottom-0 start-0 end-0 mt-5 pt-5 px-2 pb-2 pe-none z-3">
                <section
                  id="notification-panel"
                  aria-label="Recent notifications"
                  className="col-12 col-sm-8 col-md-6 col-lg-5 col-xl-4 col-xxl-3 ms-auto mh-100 d-flex flex-column bg-body text-body border rounded-3 shadow overflow-hidden pe-auto"
                >
                  <div className="d-flex align-items-center justify-content-between p-3 border-bottom">
                    <span className="fw-semibold">Notifications</span>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Close notifications"
                      onClick={() => {
                        setIsNotificationsOpen(false);
                        bellRef.current?.focus();
                      }}
                    />
                  </div>
                  <div className="overflow-auto">
                    <NotificationsList
                      loadStatus={loadStatus}
                      notifications={visibleNotifications}
                      notificationActionLoadingIds={notificationActionLoadingIds}
                      onRowClick={handleNotificationRowClick}
                      onFriendRequestAction={handleFriendRequestAction}
                      onHangoutJoinRequestAction={handleHangoutJoinRequestAction}
                      onJoinGroupCall={handleJoinGroupCallFromNotification}
                      onDismissNotification={dismissNotification}
                    />
                  </div>
                  {hasMoreNotifications && (
                    <Link
                      className="d-block text-center link-body-emphasis text-decoration-underline py-2 border-top"
                      to="/app/notifications"
                      onClick={() => setIsNotificationsOpen(false)}
                    >
                      See all
                    </Link>
                  )}
                </section>
              </div>
            )}
          </div>

          <div className="dropdown">
            <button
              className="btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm dropdown-toggle d-flex align-items-center gap-1 p-1"
              aria-label="Account"
              type="button"
              data-bs-toggle="dropdown"
              aria-expanded="false"
            >
              {userAvatarUrl ? (
                <img
                  src={userAvatarUrl}
                  alt=""
                  width="28"
                  height="28"
                  className="rounded-circle object-fit-cover"
                />
              ) : (
                <span className="badge rounded-circle text-bg-secondary p-2">{avatarLetter}</span>
              )}
              <span className="d-none d-xl-block text-break">{user?.username || "Account"}</span>
            </button>
            <ul className="dropdown-menu dropdown-menu-end">
              <li>
                <Link className="dropdown-item" to="/app/profile">
                  Profile
                </Link>
              </li>
              <li>
                <Link className="dropdown-item" to="/app/settings">
                  Settings
                </Link>
              </li>
              <li>
                <button className="dropdown-item" type="button" onClick={onLogout}>
                  Logout
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>
      {bannerNotification && (
        <div
          className={`position-absolute top-100 end-0 mt-2 col-12 col-md-6 col-xl-4 bg-body text-body border rounded-3 shadow p-3 d-flex align-items-start gap-2 z-2 fade ${isBannerVisible ? "show" : "pe-none"}`}
          role="status"
          aria-live="polite"
        >
          <NotificationAvatar name={bannerActorName} src={bannerAvatarUrl} />
          <div className="flex-grow-1 overflow-hidden">
            <div className="fw-semibold text-truncate">{bannerActorName}</div>
            <div className="small text-body text-truncate">{bannerMessage}</div>
            <div className="small text-body-secondary">{bannerTimestamp}</div>
          </div>
          <button
            type="button"
            className="btn-close flex-shrink-0"
            aria-label="Dismiss notification banner"
            onClick={dismissBanner}
          />
        </div>
      )}
      {soundSilenceNotice ? (
        <div
          className="position-absolute top-100 end-0 alert alert-secondary shadow"
          role="status"
          aria-live="polite"
        >
          {soundSilenceNotice}
        </div>
      ) : null}
    </header>
  );
}
