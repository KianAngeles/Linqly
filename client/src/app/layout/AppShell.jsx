import { Outlet, useLocation, useNavigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import HeaderBar from "./HeaderBar";
import IncomingCallModal from "../../features/calls/components/IncomingCallModal.jsx";
import UniversalChat from "../../features/chats/components/universal/UniversalChat.jsx";
import { useRef, useState } from "react";
import { useAuth } from "../../store/AuthContext";

export default function AppShell() {
  const { pathname } = useLocation();
  const hideUniversalChat = pathname === "/app/chats" || pathname.startsWith("/app/chats/");
  const dialog = useRef(null);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  function requestLogout() {
    dialog.current?.showModal();
  }

  async function confirmLogout() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logout();
      navigate("/", { replace: true });
    } finally {
      setIsLoggingOut(false);
      dialog.current?.close();
    }
  }

  return (
    <div className="d-flex min-vh-100 bg-body text-body">
      <Sidebar onLogout={requestLogout} />
      <div
        className={`col-1 flex-grow-1 d-flex flex-column z-0 ${pathname === "/app/map" || hideUniversalChat ? "vh-100" : ""}`}
      >
        <HeaderBar onLogout={requestLogout} />
        <main className={hideUniversalChat ? "flex-grow-1 overflow-hidden" : "flex-grow-1"}>
          <Outlet />
        </main>
        {!hideUniversalChat && <UniversalChat />}
      </div>
      <IncomingCallModal />
      <dialog
        ref={dialog}
        aria-labelledby="logout-title"
        className="bg-body text-body border rounded-4 shadow p-0"
        onCancel={(event) => {
          if (isLoggingOut) event.preventDefault();
        }}
        onClick={(event) => {
          if (!isLoggingOut && event.target === event.currentTarget) dialog.current.close();
        }}
      >
        <div className="p-4">
          <div className="d-flex justify-content-between align-items-center">
            <h2 id="logout-title" className="h5 mb-0">
              Log out?
            </h2>
            <button
              type="button"
              className="btn-close"
              aria-label="Close logout confirmation"
              disabled={isLoggingOut}
              onClick={() => dialog.current.close()}
            />
          </div>
          <p className="my-3">You will need to sign in again to access your account.</p>
          <div className="d-flex justify-content-end gap-2">
            <button
              type="button"
              className="btn border border-secondary text-body focus-ring focus-ring-secondary"
              disabled={isLoggingOut}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-dark border-secondary"
              disabled={isLoggingOut}
              onClick={confirmLogout}
            >
              {isLoggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
