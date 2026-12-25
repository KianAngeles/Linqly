import { NavLink, useLocation } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCall } from "../../features/calls/store/CallContext.jsx";
import { useAuth } from "../../store/AuthContext";
import { useChatsStore } from "../../features/chats/store/chatsStore.js";
import homeIcon from "../../assets/icons/sidebar-icons/home.png";
import messengerIcon from "../../assets/icons/sidebar-icons/messenger.png";
import mapIcon from "../../assets/icons/sidebar-icons/map.png";
import friendsIcon from "../../assets/icons/sidebar-icons/friends.png";
import profileIcon from "../../assets/icons/sidebar-icons/profile.png";
import settingsIcon from "../../assets/icons/sidebar-icons/setting.png";
import logoutIcon from "../../assets/icons/sidebar-icons/logout.png";
import minimizeIcon from "../../assets/icons/sidebar-icons/minimize.png";
import closeIcon from "../../assets/icons/sidebar-icons/close.png";
import linqlyLogo from "../../assets/icons/linqly-logo.png";

const SIDEBAR_COLLAPSE_STORAGE_KEY = "linqly.sidebarCollapsed";

export default function Sidebar({ onLogout }) {
  const { user } = useAuth();
  const { unreadChatsCount } = useChatsStore(user?.id);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const { mainItems, accountItems } = useMemo(() => {
    const usernameRaw = user?.username ? String(user.username) : "";
    const username = usernameRaw.replace(/^@+/, "");
    return {
      mainItems: [
        { key: "home", label: "Home", to: "/app", icon: homeIcon },
        {
          key: "messenger",
          label: "Messenger",
          to: "/app/chats",
          icon: messengerIcon,
          badgeCount: unreadChatsCount,
        },
        { key: "map", label: "Map", to: "/app/map", icon: mapIcon },
        { key: "friends", label: "Friends", to: "/app/friends", icon: friendsIcon },
      ],
      accountItems: [
        {
          key: "profile",
          label: "Profile",
          to: username ? `/app/profile/${username}` : "/app/profile",
          icon: profileIcon,
        },
        { key: "settings", label: "Settings", to: "/app/settings", icon: settingsIcon },
      ],
    };
  }, [unreadChatsCount, user?.username]);

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Keep the current session usable when storage is blocked.
      }
      return next;
    });
  }

  const location = useLocation();
  const { incomingCall } = useCall();
  const drawer = useRef(null);
  const closeButton = useRef(null);

  useEffect(() => {
    if (drawer.current.matches(".show, .showing")) closeButton.current.click();
  }, [location, incomingCall]);

  // Mapbox listens for viewport resizes but collapsing the sidebar changes only its container.
  useEffect(() => {
    if (location.pathname === "/app/map") window.dispatchEvent(new Event("resize"));
  }, [collapsed, location.pathname]);

  function requestLogout() {
    if (drawer.current.matches(".show, .showing")) {
      drawer.current.addEventListener("hidden.bs.offcanvas", onLogout, { once: true });
      closeButton.current.click();
    } else {
      onLogout();
    }
  }

  const labelClass = collapsed ? "d-lg-none" : "";
  const itemClass =
    "list-group-item list-group-item-action d-flex align-items-center gap-3 rounded-3 py-2 px-3";
  return (
    <aside
      id="navigation"
      ref={drawer}
      tabIndex={-1}
      aria-label="Workspace navigation"
      className="offcanvas-lg offcanvas-start sticky-lg-top align-self-start flex-shrink-0"
    >
      <div className="vh-100 overflow-y-auto bg-body-tertiary border-end p-2 d-flex flex-column gap-4">
        <div className="d-flex align-items-center justify-content-between gap-2 px-2 pt-2">
          <NavLink
            to="/app"
            end
            aria-label="Go to home"
            className={`d-flex align-items-center gap-2 text-body text-decoration-none fw-bold fs-5 ${labelClass}`}
          >
            <img
              src={linqlyLogo}
              alt=""
              width="40"
              height="40"
              className="bg-white rounded-3 object-fit-contain"
            />
            Linqly
          </NavLink>
          <button
            ref={closeButton}
            type="button"
            className="btn-close d-lg-none me-2"
            aria-label="Close navigation"
            data-bs-dismiss="offcanvas"
            data-bs-target="#navigation"
          />
          <button
            type="button"
            className="btn btn-light d-none d-lg-block mx-auto p-2 rounded-circle"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={toggleSidebar}
          >
            <img src={collapsed ? closeIcon : minimizeIcon} alt="" width="20" height="20" />
          </button>
        </div>
        <nav aria-label="Workspace" className="d-flex flex-column flex-grow-1 gap-4">
          {Object.entries({ Main: mainItems, Account: accountItems }).map(([name, items]) => (
            <div key={name} className="list-group list-group-flush gap-1">
              <div
                className={`small text-uppercase fw-semibold text-body-secondary px-3 mb-1 ${labelClass}`}
              >
                {name}
              </div>
              {items.map((item) => (
                <NavLink
                  key={item.key}
                  to={item.to}
                  end={item.to === "/app"}
                  className={({ isActive }) =>
                    `${itemClass} ${isActive ? "bg-body-secondary fw-bold border-start border-4 border-secondary" : "border-0"}`
                  }
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                >
                  <img
                    src={item.icon}
                    alt=""
                    width="28"
                    height="28"
                    className="bg-white rounded-circle p-1"
                  />
                  <span className={labelClass}>{item.label}</span>
                  {item.badgeCount > 0 && (
                    <span className="badge rounded-pill text-bg-secondary ms-auto">
                      {item.badgeCount}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
          <button
            type="button"
            className={`${itemClass} mt-auto border-0`}
            onClick={requestLogout}
            title="Logout"
            aria-label="Logout"
          >
            <img
              src={logoutIcon}
              alt=""
              width="28"
              height="28"
              className="bg-white rounded-circle p-1"
            />
            <span className={labelClass}>Logout</span>
          </button>
        </nav>
      </div>
    </aside>
  );
}
