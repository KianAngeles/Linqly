import { useEffect, useRef } from "react";
import bootstrap from "bootstrap/dist/js/bootstrap.bundle.min.js";

const MODE_TITLES = {
  chats: "Chats",
  archive: "Archive",
  requests: "Message Requests",
};

export default function ChatSidebarHeader({ mode, onModeChange, requestCount }) {
  const menuButton = useRef(null);
  const focusOnModeChange = useRef(false);
  const isChats = mode === "chats";

  useEffect(() => {
    const toggle = menuButton.current;
    if (focusOnModeChange.current) {
      focusOnModeChange.current = false;
      toggle.focus();
    }
    return () => bootstrap.Dropdown.getInstance(toggle)?.dispose();
  }, [isChats]);

  function selectMode(nextMode) {
    const toggle = menuButton.current;
    bootstrap.Dropdown.getInstance(toggle)?.hide();
    focusOnModeChange.current = true;
    onModeChange(nextMode);
  }

  return (
    <header className="d-flex align-items-center justify-content-between gap-2">
      <h1 className="h5 mb-0 text-break">{MODE_TITLES[mode]}</h1>
      <div className="dropdown flex-shrink-0">
        {isChats ? (
          <>
            <button
              ref={menuButton}
              type="button"
              className="btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm px-2"
              aria-label={requestCount ? `Open chat sidebar menu (${requestCount} message requests)` : "Open chat sidebar menu"}
              data-bs-toggle="dropdown"
              aria-expanded="false"
            >
              <span aria-hidden="true">…</span>
              {requestCount > 0 && <span className="badge text-bg-secondary ms-1">{requestCount}</span>}
            </button>
            <ul className="dropdown-menu dropdown-menu-end shadow-sm">
              <li>
                <button type="button" className="dropdown-item" onClick={() => selectMode("archive")}>
                  Archive
                </button>
              </li>
              <li>
                <button type="button" className="dropdown-item" onClick={() => selectMode("requests")}>
                  Message Requests
                </button>
              </li>
            </ul>
          </>
        ) : (
          <button
            ref={menuButton}
            type="button"
            className="btn border border-secondary text-body focus-ring focus-ring-secondary btn-sm px-2"
            aria-label="Back to chats"
            onClick={() => selectMode("chats")}
          >
            <span aria-hidden="true">←</span>
          </button>
        )}
      </div>
    </header>
  );
}
