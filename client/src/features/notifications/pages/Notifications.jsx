import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import NotificationsList from "../components/NotificationsList";
import { useAuth } from "../../../store/AuthContext";
import { useNotificationsDropdownData } from "../hooks/useNotificationsDropdownData";
import { useDarkMode } from "../../../shared/ui/theme";

const FILTERS = ["all", "unread", "requests", "hangouts", "messages"];

function normalizeDayStart(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getBucketLabel(ts) {
  const nowStart = normalizeDayStart(Date.now());
  const createdStart = normalizeDayStart(ts);
  const diffDays = Math.floor((nowStart - createdStart) / (24 * 60 * 60 * 1000));
  if (diffDays <= 0) return "Today";
  if (diffDays <= 7) return "This week";
  return "Earlier";
}

function matchesFilter(notification, filter) {
  if (filter === "all") return true;
  if (filter === "unread") return notification?.isRead === false;
  if (filter === "requests") {
    return (
      notification?.type === "friend_request" ||
      notification?.type === "hangout_join_request" ||
      notification?.type === "group_chat_add_request"
    );
  }
  if (filter === "hangouts") {
    return (
      notification?.type === "hangout_created" ||
      notification?.type === "hangout_joined" ||
      notification?.type === "hangout_join_request" ||
      notification?.type === "hangout_join_request_accepted" ||
      notification?.type === "hangout_starts_at_updated"
    );
  }
  if (filter === "messages") {
    return (
      notification?.type === "message_request" ||
      notification?.type === "message_request_accepted" ||
      notification?.type === "message_request_declined"
    );
  }
  return true;
}

export default function Notifications() {
  const nav = useNavigate();
  const { accessToken } = useAuth();
  const [activeFilter, setActiveFilter] = useState("all");
  const {
    loadStatus,
    unreadCount,
    sortedNotifications,
    notificationActionLoadingIds,
    handleNotificationRowClick,
    handleJoinGroupCallFromNotification,
    handleFriendRequestAction,
    handleHangoutJoinRequestAction,
    markAllRead,
    clearRead,
    dismissNotification,
  } = useNotificationsDropdownData({
    accessToken,
    nav,
    joinGroupCall: null,
    limit: 500,
    enableBanner: false,
  });

  const filteredNotifications = useMemo(
    () => sortedNotifications.filter((n) => matchesFilter(n, activeFilter)),
    [activeFilter, sortedNotifications]
  );

  const grouped = useMemo(() => {
    const buckets = {
      Today: [],
      "This week": [],
      Earlier: [],
    };
    for (const item of filteredNotifications) {
      const ts = new Date(item.createdAt).getTime();
      const label = Number.isFinite(ts) ? getBucketLabel(ts) : "Earlier";
      buckets[label].push(item);
    }
    return buckets;
  }, [filteredNotifications]);

  const dark = useDarkMode();
  const primary = dark ? "btn btn-light" : "btn btn-dark";
  const secondary = dark ? "btn btn-outline-light border-light" : "btn btn-outline-dark border-dark";

  const pendingActionsCount = useMemo(
    () =>
      sortedNotifications.filter((n) => {
        const friendPending =
          n.type === "friend_request" &&
          n?.meta?.friendRequestStatus !== "accepted" &&
          n?.meta?.friendRequestStatus !== "declined";
        const hangoutPending =
          n.type === "hangout_join_request" &&
          n?.meta?.hangoutJoinRequestStatus !== "accepted" &&
          n?.meta?.hangoutJoinRequestStatus !== "declined" &&
          n?.meta?.joinRequestStatus !== "accepted" &&
          n?.meta?.joinRequestStatus !== "declined";
        return friendPending || hangoutPending;
      }).length,
    [sortedNotifications]
  );

  return (
    <div className="col-12 col-xl-10 mx-auto px-2 px-sm-3 py-4 text-body">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
        <h3 className="fw-bold mb-0">Notifications</h3>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className={primary} onClick={markAllRead} disabled={!sortedNotifications.length}>
            Mark all as read
          </button>
          <button type="button" className={secondary} onClick={clearRead} disabled={!sortedNotifications.length}>
            Clear read
          </button>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Notification filters">
        {FILTERS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={activeFilter === key}
            className={`${activeFilter === key ? primary : secondary} rounded-pill px-3 py-2`}
            onClick={() => setActiveFilter(key)}
          >
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </button>
        ))}
      </div>

      <div className="row g-3">
        {loadStatus === "ready" && (
          <aside className="col-12 col-lg-3 order-lg-last" aria-label="Notification summary">
            <div className="d-flex flex-wrap flex-lg-column gap-2">
              <div className="border rounded-3 bg-body p-3 flex-grow-1">
                <div className="small text-body-secondary">Unread</div>
                <div className="fs-4 fw-semibold">{unreadCount}</div>
              </div>
              <div className="border rounded-3 bg-body p-3 flex-grow-1">
                <div className="small text-body-secondary">Pending actions</div>
                <div className="fs-4 fw-semibold">{pendingActionsCount}</div>
              </div>
            </div>
          </aside>
        )}
        <section className="col-12 col-lg-9" aria-label="Notification list">
          <div className="border rounded-3 bg-body overflow-hidden">
            {filteredNotifications.length === 0 ? (
              <NotificationsList
                loadStatus={loadStatus}
                emptyText={
                  <>
                    <strong className="d-block text-body mb-1">No updates yet</strong>
                    Friend, hangout, and request updates will appear here.
                  </>
                }
              />
            ) : (
              Object.entries(grouped).map(([label, items]) => items.length > 0 && (
                <div key={label}>
                  <h4 className="fs-6 fw-semibold bg-body-tertiary px-3 py-2 mb-0">{label}</h4>
                  <NotificationsList
                    notifications={items}
                    notificationActionLoadingIds={notificationActionLoadingIds}
                    onRowClick={handleNotificationRowClick}
                    onFriendRequestAction={handleFriendRequestAction}
                    onHangoutJoinRequestAction={handleHangoutJoinRequestAction}
                    onJoinGroupCall={handleJoinGroupCallFromNotification}
                    onDismissNotification={dismissNotification}
                  />
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
