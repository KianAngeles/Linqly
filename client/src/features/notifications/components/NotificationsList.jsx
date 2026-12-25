import { useDarkMode } from "../../../shared/ui/theme";
import NotificationAvatar from "./NotificationAvatar";
import { GROUP_CALLS_ENABLED } from "../../../shared/constants/featureFlags.js";
import {
  formatNotificationTime,
  getNotificationMessage,
  resolveAvatarUrl,
} from "../hooks/useNotificationsDropdownData";

export default function NotificationsList({
  notifications = [],
  notificationActionLoadingIds = [],
  onRowClick,
  onFriendRequestAction,
  onHangoutJoinRequestAction,
  onJoinGroupCall,
  onDismissNotification,
  loadStatus = "ready",
  emptyText = "No notifications yet",
  className = "",
}) {
  const dark = useDarkMode();
  const primary = dark ? "btn btn-light" : "btn btn-dark";
  const secondary = dark ? "btn btn-outline-light border-light" : "btn btn-outline-dark border-dark";

  if (loadStatus === "loading") {
    return (
      <div role="status" className="d-flex align-items-center justify-content-center gap-2 py-4">
        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
        Loading notifications
      </div>
    );
  }
  if (loadStatus === "error") {
    return <div role="alert" className="alert alert-secondary m-2">Unable to load notifications.</div>;
  }
  if (!notifications.length) {
    return <div role="status" className="text-center text-body-secondary p-4">{emptyText}</div>;
  }

  return (
    <ul className={`list-group list-group-flush ${className}`}>
      {notifications.map((notification) => {
        const actorName =
          notification.actor?.displayName ||
          notification.actor?.username ||
          "User";
        const avatarUrl = resolveAvatarUrl(notification.actor?.avatarUrl || "");
        const message = getNotificationMessage(notification);
        const timestamp = formatNotificationTime(notification.createdAt);
        const requestStatus = notification?.meta?.friendRequestStatus;
        const hangoutRequestStatus =
          notification?.meta?.hangoutJoinRequestStatus ||
          notification?.meta?.joinRequestStatus;
        const showFriendRequestActions =
          notification.type === "friend_request" &&
          requestStatus !== "accepted" &&
          requestStatus !== "declined";
        const showHangoutJoinRequestActions =
          notification.type === "hangout_join_request" &&
          hangoutRequestStatus !== "accepted" &&
          hangoutRequestStatus !== "declined";
        const showGroupCallJoinAction =
          GROUP_CALLS_ENABLED && notification.type === "group_call_started";
        const actionLoading = notificationActionLoadingIds.includes(
          String(notification._id)
        );

        const requestAction = showFriendRequestActions
          ? onFriendRequestAction
          : showHangoutJoinRequestActions
            ? onHangoutJoinRequestAction
            : null;
        const unread = notification.isRead === false;

        return (
          <li key={notification._id} className="list-group-item p-2">
            <div className="d-flex align-items-start gap-1">
              <button
                type="button"
                className="list-group-item list-group-item-action d-flex gap-2 p-2 rounded border-0 text-start text-body"
                onClick={() => onRowClick?.(notification)}
              >
                <NotificationAvatar name={actorName} src={avatarUrl} />
                <span className="text-break overflow-hidden">
                  <span className="d-block fw-semibold">
                    {actorName}
                    {unread && (
                      <span className="badge rounded-pill text-bg-secondary ms-1">Unread</span>
                    )}
                  </span>
                  <span className="d-block small text-body">{message}</span>
                  <span className="d-block small text-body-secondary">{timestamp}</span>
                </span>
              </button>
              {onDismissNotification && (
                <button
                  type="button"
                  className="btn-close flex-shrink-0 p-2"
                  aria-label="Delete notification"
                  onClick={() => onDismissNotification(notification._id)}
                />
              )}
            </div>
            {(requestAction || showGroupCallJoinAction) && (
              <div className="d-flex flex-wrap gap-2 px-2 pb-1" aria-busy={actionLoading}>
                <button
                  type="button"
                  className={primary}
                  disabled={actionLoading}
                  onClick={() => requestAction
                    ? requestAction(notification, "accept")
                    : onJoinGroupCall?.(notification)}
                >
                  {actionLoading && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
                  {requestAction ? "Accept" : "Join"}
                </button>
                {requestAction && (
                  <button
                    type="button"
                    className={secondary}
                    disabled={actionLoading}
                    onClick={() => requestAction(notification, "decline")}
                  >
                    Decline
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
