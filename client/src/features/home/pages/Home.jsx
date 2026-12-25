import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import HomeMapPreview from "../components/HomeMapPreview";
import NotificationAvatar from "../../notifications/components/NotificationAvatar";
import { useAuth } from "../../../store/AuthContext";
import { chatsApi } from "../../../api/chats.api";
import { hangoutsApi } from "../../../api/hangouts.api";
import { friendsApi } from "../../../api/friends.api";
import { socket } from "../../../shared/realtime/socket.js";
import NotificationsList from "../../notifications/components/NotificationsList.jsx";
import {
  resolveAvatarUrl,
  useNotificationsDropdownData,
} from "../../notifications/hooks/useNotificationsDropdownData.js";
import friendsIcon from "../../../assets/icons/sidebar-icons/friends.png";
import mapIcon from "../../../assets/icons/sidebar-icons/map.png";
import messengerIcon from "../../../assets/icons/sidebar-icons/messenger.png";

const rowClass =
  "list-group-item list-group-item-action text-body d-flex align-items-center gap-2 px-0 py-3 focus-ring focus-ring-secondary";

function Icon({ src }) {
  return (
    <img
      src={src}
      width="40"
      height="40"
      className="rounded-circle bg-light p-2 flex-shrink-0"
      alt=""
    />
  );
}

function PresenceLink({ to, icon, count, label, children }) {
  return (
    <Link to={to} className={rowClass + " border-0"}>
      <Icon src={icon} />
      <div>
        <div className="fw-semibold">
          <span className="fs-5">{count}</span> {label}
        </div>
        <div className="small text-body-secondary">{children}</div>
      </div>
      <span aria-hidden="true" className="ms-auto">
        &gt;
      </span>
    </Link>
  );
}

function EmptyActivity({ icons, title, children }) {
  return (
    <div className="text-center p-3">
      <div className="d-flex justify-content-center mb-2">
        {icons.map((src) => (
          <Icon key={src} src={src} />
        ))}
      </div>
      <p className="fw-semibold mb-1">{title}</p>
      <p className="small text-body-secondary mb-0">{children}</p>
    </div>
  );
}

function Loading({ children }) {
  return (
    <div role="status" className="text-body-secondary d-flex align-items-center gap-2 py-3">
      <span aria-hidden="true" className="spinner-border spinner-border-sm" />
      {children}
    </div>
  );
}

export default function Home() {
  const nav = useNavigate();
  const { user, accessToken } = useAuth();
  const [chatsLoading, setChatsLoading] = useState(true);
  const [chats, setChats] = useState([]);
  const [chatError, setChatError] = useState("");
  const [hangouts, setHangouts] = useState([]);
  const [hangoutsLoading, setHangoutsLoading] = useState(false);
  const [hangoutsError, setHangoutsError] = useState("");
  const [coords, setCoords] = useState(null);
  const [locationLoading, setLocationLoading] = useState(() => Boolean(navigator.geolocation));
  const [presence, setPresence] = useState({ onlineFriends: 0, totalFriends: 0 });
  const [nowMs, setNowMs] = useState(0);
  const nearbyRadiusKm = 5;
  const {
    loadStatus,
    visibleNotifications,
    sortedNotifications,
    notificationActionLoadingIds,
    handleNotificationRowClick,
    handleJoinGroupCallFromNotification,
    handleFriendRequestAction,
    handleHangoutJoinRequestAction,
  } = useNotificationsDropdownData({
    accessToken,
    nav,
    joinGroupCall: null,
    limit: 8,
    enableBanner: false,
  });

  const greeting = useMemo(() => {
    const hour = new Date(nowMs || 0).getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }, [nowMs]);

  const formatDateTime = (value) => {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString();
  };

  const toHaversineMeters = (a, b) => {
    if (!a || !b) return null;
    const toRad = (n) => (n * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  };

  const formatDistance = (meters) => {
    const numeric = Number(meters);
    if (!Number.isFinite(numeric)) return "";
    return `${(numeric / 1000).toFixed(1)} km`;
  };

  const getHangoutDistanceText = (hangout) => {
    const metersFromApi = Number(hangout?.distanceMeters);
    if (Number.isFinite(metersFromApi)) return formatDistance(metersFromApi);
    const coordsPair = hangout?.location?.coordinates;
    if (!coords || !Array.isArray(coordsPair) || coordsPair.length < 2) return "Nearby";
    const meters = toHaversineMeters(
      { lng: coords.lng, lat: coords.lat },
      { lng: Number(coordsPair[0]), lat: Number(coordsPair[1]) },
    );
    if (!Number.isFinite(meters)) return "Nearby";
    return formatDistance(meters);
  };

  const formatTimeAgo = (timestamp) => {
    if (!timestamp) return "";
    const createdAt = new Date(timestamp).getTime();
    if (Number.isNaN(createdAt)) return "";
    const diffMs = Math.max(0, nowMs - createdAt);
    const hourMs = 60 * 60 * 1000;
    const dayMs = 24 * hourMs;
    const weekMs = 7 * dayMs;
    const monthMs = 30 * dayMs;
    const yearMs = 365 * dayMs;

    if (diffMs < hourMs) {
      const mins = Math.max(1, Math.floor(diffMs / (60 * 1000)));
      return `${mins}m`;
    }
    if (diffMs < dayMs) {
      const hours = Math.max(1, Math.floor(diffMs / hourMs));
      return `${hours}h`;
    }
    if (diffMs < weekMs) {
      const days = Math.max(1, Math.floor(diffMs / dayMs));
      return `${days}d`;
    }
    if (diffMs < monthMs) {
      const weeks = Math.max(1, Math.floor(diffMs / weekMs));
      return `${weeks}w`;
    }
    if (diffMs < yearMs) {
      const months = Math.max(1, Math.floor(diffMs / monthMs));
      return `${months}m`;
    }
    const years = Math.max(1, Math.floor(diffMs / yearMs));
    return `${years}y`;
  };

  const getChatTitle = (chat) =>
    chat.displayName ||
    chat.name ||
    chat.otherUser?.username ||
    (chat.type ? `${chat.type} chat` : "Direct chat");

  const getChatAvatar = (chat) => {
    const avatarUrl =
      chat.type === "group" || chat.type === "hangout"
        ? chat.avatarUrl || ""
        : chat.otherUser?.avatarUrl || "";
    return resolveAvatarUrl(avatarUrl);
  };

  const getChatLink = (chat) => {
    const id = chat?._id ? String(chat._id) : "";
    return id ? `/app/chats/${id}` : "/app/chats";
  };

  const getHangoutCreatorAvatar = (hangout) => resolveAvatarUrl(hangout.creator?.avatarUrl);
  const getHangoutCreatorName = (hangout) =>
    hangout?.creator?.displayName || hangout?.creator?.username || "Unknown";

  const getHangoutMapLink = (hangout) => {
    const id = String(hangout?._id || "");
    if (!id) return "/app/map";
    return `/app/map?hangoutId=${encodeURIComponent(id)}`;
  };

  const getHangoutJoinedCount = (hangout) => {
    if (Number.isFinite(Number(hangout?.joinedCount))) {
      return Number(hangout.joinedCount);
    }
    if (Number.isFinite(Number(hangout?.attendeeCount))) {
      return Number(hangout.attendeeCount);
    }
    if (Array.isArray(hangout?.attendees)) {
      return hangout.attendees.length;
    }
    return 0;
  };

  const isHangoutOngoing = useCallback(
    (hangout) => {
      if (hangout?.ongoing === true) return true;
      if (String(hangout?.status || "").toLowerCase() === "ongoing") return true;
      const startsAt = hangout?.startsAt ? new Date(hangout.startsAt).getTime() : NaN;
      const endsAt = hangout?.endsAt ? new Date(hangout.endsAt).getTime() : NaN;
      const now = nowMs;
      if (!Number.isNaN(startsAt) && !Number.isNaN(endsAt)) {
        return now >= startsAt && now <= endsAt;
      }
      return false;
    },
    [nowMs],
  );

  const truncateText = (value, maxLength = 52) => {
    const text = String(value || "");
    if (text.length <= maxLength) return text;
    return `${text.slice(0, maxLength)}...`;
  };

  const toTimeValue = (value) => {
    if (!value) return 0;
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
  };

  const objectIdToIsoTime = (id) => {
    const raw = String(id || "").trim();
    if (!/^[a-fA-F0-9]{24}$/.test(raw)) return null;
    const seconds = Number.parseInt(raw.slice(0, 8), 16);
    if (!Number.isFinite(seconds)) return null;
    return new Date(seconds * 1000).toISOString();
  };

  const getHangoutActivityTimestamp = (hangout) => {
    const updatedAtMs = toTimeValue(hangout?.updatedAt);
    const createdAtMs = toTimeValue(hangout?.createdAt);
    if (updatedAtMs > 0 && createdAtMs > 0) {
      return updatedAtMs >= createdAtMs ? hangout.updatedAt : hangout.createdAt;
    }
    if (updatedAtMs > 0) return hangout.updatedAt;
    if (createdAtMs > 0) return hangout.createdAt;
    return objectIdToIsoTime(hangout?._id);
  };

  const getSnapshotStatus = useCallback(
    (hangout) => {
      if (isHangoutOngoing(hangout)) return "ongoing";
      const startsAtMs = hangout?.startsAt ? new Date(hangout.startsAt).getTime() : NaN;
      if (!Number.isNaN(startsAtMs)) {
        const delta = startsAtMs - nowMs;
        if (delta > 0 && delta <= 60 * 60 * 1000) return "starting-soon";
      }
      return "idle";
    },
    [isHangoutOngoing, nowMs],
  );

  const snapshotActiveCount = useMemo(() => {
    const statuses = (hangouts || []).map((hangout) => getSnapshotStatus(hangout));
    const active = statuses.filter(
      (status) => status === "ongoing" || status === "starting-soon",
    ).length;
    return active > 0 ? active : statuses.length;
  }, [hangouts, getSnapshotStatus]);

  const peoplePlacesActivity = [
    ...hangouts.map((hangout, index) => {
      const creatorName = getHangoutCreatorName(hangout);
      const isLive = isHangoutOngoing(hangout);
      return {
        id: String(hangout?._id || `hangout-${index}`),
        primary: `${creatorName} ${isLive ? "is hosting" : "scheduled"} ${truncateText(hangout?.title || "a hangout", 30)}`,
        secondary: isLive
          ? `${getHangoutDistanceText(hangout)} away \u2022 ${getHangoutJoinedCount(hangout)} joined`
          : `Starts ${hangout.timeLabel || formatDateTime(hangout.startsAt) || "soon"}`,
        timestamp: getHangoutActivityTimestamp(hangout),
        avatarUrl: getHangoutCreatorAvatar(hangout),
      };
    }),
    ...sortedNotifications
      .filter((notification) => notification?.type === "hangout_starts_at_updated")
      .map((notification, index) => {
        const actorName =
          notification?.actor?.displayName || notification?.actor?.username || "Someone";
        const title = notification?.hangout?.title || "a hangout";
        const nextStartsAt = notification?.meta?.nextStartsAt;
        return {
          id: `start-update-${String(notification?._id || index)}`,
          primary: `${actorName} updated ${truncateText(title, 30)}`,
          secondary: `Starts ${formatDateTime(nextStartsAt) || "time updated"}`,
          timestamp: notification?.createdAt || objectIdToIsoTime(notification?._id),
          avatarUrl: resolveAvatarUrl(notification.actor?.avatarUrl),
        };
      }),
  ]
    .sort((a, b) => toTimeValue(b.timestamp) - toTimeValue(a.timestamp))
    .slice(0, 8);

  useEffect(() => {
    const tick = () => setNowMs(new Date().getTime());
    tick();
    const timer = window.setInterval(tick, 30 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) return;
    let active = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!active) return;
        setCoords({ lng: pos.coords.longitude, lat: pos.coords.latitude });
        setLocationLoading(false);
      },
      () => {
        if (active) setLocationLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const loadChats = useCallback(() => {
    if (!accessToken) return;
    chatsApi
      .list(accessToken)
      .then((data) => {
        setChats(data.chats || []);
        setChatError("");
      })
      .catch((err) => setChatError(err.message || "Failed to load chats"))
      .finally(() => setChatsLoading(false));
  }, [accessToken]);

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  useEffect(() => {
    if (!accessToken) return;
    const onNewMessage = () => {
      loadChats();
    };

    socket.on("message:new", onNewMessage);
    return () => socket.off("message:new", onNewMessage);
  }, [accessToken, loadChats]);

  useEffect(() => {
    if (!accessToken || !coords) return;
    const loadHangouts = () => {
      setHangoutsLoading(true);
      hangoutsApi
        .feed(accessToken, { ...coords, radius: 5000 })
        .then((data) => {
          setHangouts(data.hangouts || []);
          setHangoutsError("");
        })
        .catch((err) => setHangoutsError(err.message || "Failed to load hangouts"))
        .finally(() => setHangoutsLoading(false));
    };

    loadHangouts();

    const onHangoutActivity = () => {
      loadHangouts();
    };

    socket.on("hangout:new", onHangoutActivity);
    socket.on("hangout:update", onHangoutActivity);

    return () => {
      socket.off("hangout:new", onHangoutActivity);
      socket.off("hangout:update", onHangoutActivity);
    };
  }, [accessToken, coords]);

  useEffect(() => {
    if (!accessToken) return;
    friendsApi
      .presence(accessToken)
      .then((data) =>
        setPresence({
          onlineFriends: data.onlineFriends || 0,
          totalFriends: data.totalFriends || 0,
        }),
      )
      .catch(() => {});
  }, [accessToken]);

  const busy = locationLoading || hangoutsLoading;
  return (
    <div className="container-fluid px-2 px-sm-3 px-xl-4 py-4 text-body">
      <h1 className="h3 fw-bold text-break">
        {greeting}, {user?.username || "there"}
      </h1>
      <p className="text-body-secondary mb-4">Here is what is happening around you</p>

      <div className="row g-3">
        <div className="col-12 col-md-6 col-xl-4">
          <section className="card bg-body shadow-none rounded-4 p-3 h-100">
            <h2 className="h5 fw-semibold mb-3">Active Hangouts Near Me</h2>
            {busy && <Loading>Loading hangouts...</Loading>}
            {hangoutsError && (
              <div role="alert" className="alert alert-secondary text-break">
                {hangoutsError}
              </div>
            )}
            {!busy && !hangoutsError && !hangouts.length && (
              <p className="text-body-secondary" role="status">
                {coords
                  ? "No active hangouts nearby yet."
                  : "Share your location to see hangouts near you."}
              </p>
            )}
            <div className="list-group list-group-flush">
              {hangouts.slice(0, 5).map((h) => {
                const ongoing = isHangoutOngoing(h);
                const host = getHangoutCreatorName(h);
                return (
                  <Link key={h._id} to={getHangoutMapLink(h)} className={rowClass}>
                    <NotificationAvatar name={host} src={getHangoutCreatorAvatar(h)} />
                    <div className="flex-grow-1 overflow-hidden">
                      <div className="d-flex align-items-center gap-2">
                        <span className="fw-semibold text-truncate" title={h.title}>
                          {h.title || "Untitled"}
                        </span>
                        <span className="ms-auto badge rounded-pill text-bg-secondary">
                          {ongoing ? "Join now" : "Join"}
                        </span>
                      </div>
                      <div className="small text-body-secondary text-truncate" title={host}>
                        Hosted by {host}
                      </div>
                      <div className="small text-body-secondary d-flex align-items-center gap-2 flex-wrap">
                        <span>
                          <span aria-hidden="true">&#x1F4CD;</span> {getHangoutDistanceText(h)}
                        </span>
                        <span>
                          <span aria-hidden="true">&#x1F465;</span> {getHangoutJoinedCount(h)}{" "}
                          joined
                        </span>
                        {ongoing && (
                          <span className="badge bg-body-secondary text-body">Ongoing</span>
                        )}
                      </div>
                      <div className="small text-body-secondary text-break">
                        {!ongoing && "Scheduled: "}
                        {h.timeLabel || formatDateTime(h.startsAt) || "Time TBD"}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        <div className="col-12 col-md-6 col-xl-5">
          <HomeMapPreview
            coords={coords}
            locationLoading={locationLoading}
            hangouts={hangouts}
            getStatus={getSnapshotStatus}
            activeCount={snapshotActiveCount}
            radius={nearbyRadiusKm}
          />
        </div>

        <div className="col-12 col-md-5 col-xl-3">
          <section className="card bg-body shadow-none rounded-4 p-3 h-100">
            <h2 className="h5 fw-semibold mb-3">Recent Chats</h2>
            {chatError && (
              <div role="alert" className="alert alert-secondary text-break">
                {chatError}
              </div>
            )}
            {chatsLoading && <Loading>Loading chats...</Loading>}
            {!chatsLoading && !chatError && !chats.length && (
              <p role="status" className="text-body-secondary">
                No recent chats yet.
              </p>
            )}
            <div className="list-group list-group-flush">
              {chats.slice(0, 6).map((chat, index) => {
                const title = getChatTitle(chat);
                return (
                  <Link key={chat._id || index} to={getChatLink(chat)} className={rowClass}>
                    <span className="position-relative flex-shrink-0">
                      <NotificationAvatar name={title} src={getChatAvatar(chat)} />
                      {chat.type === "direct" && chat.otherUser?.isOnline && (
                        <span className="position-absolute bottom-0 end-0 rounded-circle bg-dark border border-light p-1">
                          <span className="visually-hidden">Online</span>
                        </span>
                      )}
                    </span>
                    <div className="flex-grow-1 overflow-hidden">
                      <div className="fw-semibold text-truncate" title={title}>
                        {title}
                      </div>
                      <div className="text-body-secondary small text-truncate">
                        {chat.lastMessageText || "No messages yet"}
                      </div>
                    </div>
                    <div className="flex-shrink-0 text-end">
                      <div className="small text-body-secondary">
                        {formatTimeAgo(chat.lastMessageAt || chat.updatedAt) || "--"}
                      </div>
                      {(index === 0 || index === 2) && (
                        <span className="badge rounded-pill text-bg-secondary">
                          {index === 0 ? "2" : "1"}
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        <div className="col-12 col-md-7 col-xl-9">
          <section className="card bg-body shadow-none rounded-4 p-3">
            <h2 className="h5 fw-semibold mb-3">Activity Feed</h2>
            <div className="row g-3">
              <div className="col-12 col-xl-6">
                <h3 className="small fw-semibold text-uppercase text-body-secondary">Updates</h3>
                {loadStatus === "ready" && !visibleNotifications.length ? (
                  <EmptyActivity icons={[messengerIcon]} title="No updates yet">
                    Friend, hangout, and request updates will appear here.
                  </EmptyActivity>
                ) : (
                  <div className={visibleNotifications.length ? "ratio ratio-4x3" : undefined}>
                    <NotificationsList
                      notifications={visibleNotifications}
                      loadStatus={loadStatus}
                      notificationActionLoadingIds={notificationActionLoadingIds}
                      onRowClick={handleNotificationRowClick}
                      onFriendRequestAction={handleFriendRequestAction}
                      onHangoutJoinRequestAction={handleHangoutJoinRequestAction}
                      onJoinGroupCall={handleJoinGroupCallFromNotification}
                      emptyText="No updates yet"
                      className="overflow-auto"
                    />
                  </div>
                )}
              </div>
              <div className="col-12 col-xl-6">
                <h3 className="small fw-semibold text-uppercase text-body-secondary">
                  People &amp; Places
                </h3>
                {!peoplePlacesActivity.length ? (
                  <EmptyActivity
                    icons={[friendsIcon, mapIcon]}
                    title="No people or hangout activity yet"
                  >
                    Friend, hangout, and call updates will appear here.
                  </EmptyActivity>
                ) : (
                  <ul className="list-group list-group-flush">
                    {peoplePlacesActivity.map((item) => (
                      <li
                        key={item.id}
                        className="list-group-item d-flex gap-2 align-items-center px-0"
                      >
                        {item.avatarUrl ? (
                          <NotificationAvatar src={item.avatarUrl} name={item.primary} />
                        ) : (
                          <Icon src={mapIcon} />
                        )}
                        <div className="overflow-hidden flex-grow-1">
                          <div className="fw-semibold text-truncate" title={item.primary}>
                            {item.primary}
                          </div>
                          <div className="small text-body-secondary text-truncate">
                            {item.secondary}
                          </div>
                        </div>
                        <span className="small text-body-secondary flex-shrink-0">
                          {formatTimeAgo(item.timestamp) || "--"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </div>
        <div className="col-12 col-xl-3">
          <section className="card bg-body shadow-none rounded-4 p-3">
            <h2 className="h5 fw-semibold mb-3">Presence Awareness</h2>
            <div className="list-group list-group-flush flex-md-row flex-xl-column gap-md-3 gap-xl-0">
              <PresenceLink
                to="/app/friends"
                icon={friendsIcon}
                count={presence.onlineFriends}
                label="Friends online"
              >
                of {presence.totalFriends} total
              </PresenceLink>
              <PresenceLink
                to="/app/map"
                icon={mapIcon}
                count={hangouts.length}
                label="Nearby hangouts"
              >
                Within {nearbyRadiusKm} km of you
              </PresenceLink>
              <PresenceLink
                to="/app/chats"
                icon={messengerIcon}
                count={chats.length}
                label="Active chats"
              >
                Across your circles
              </PresenceLink>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
