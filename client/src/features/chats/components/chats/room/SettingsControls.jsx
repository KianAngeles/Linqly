import { useEffect, useRef } from "react";
import bootstrap from "bootstrap/dist/js/bootstrap.bundle.min.js";
import TimelineDialog from "./TimelineDialog";

export function SettingsMenu({ label, title, children, disabled = false }) {
  const toggle = useRef(null);
  useEffect(() => {
    const element = toggle.current;
    return () => bootstrap.Dropdown.getInstance(element)?.dispose();
  }, []);

  function select(event) {
    if (!event.target.closest("button")) return;
    bootstrap.Dropdown.getInstance(toggle.current)?.hide();
    toggle.current.focus();
  }

  return (
    <div className="dropdown">
      <button
        ref={toggle}
        type="button"
        className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-wrap"
        title={title}
        aria-label={title}
        disabled={disabled}
        data-bs-toggle="dropdown"
        aria-expanded="false"
      >
        {label}
      </button>
      <div className="dropdown-menu dropdown-menu-end shadow-sm" onClickCapture={select}>
        {children}
      </div>
    </div>
  );
}

export function SettingsDialog({ title, onClose, busy, error, children }) {
  return (
    <TimelineDialog title={title} onClose={() => { if (!busy) onClose(); }}>
      {error && <p role="alert" className="alert alert-danger text-break p-2 mb-0">{error}</p>}
      <fieldset disabled={busy} className="d-flex flex-column gap-2">
        {children}
      </fieldset>
      {busy && <span role="status" className="small text-body-secondary">Saving…</span>}
    </TimelineDialog>
  );
}
