import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDarkMode } from "../../../shared/ui/theme";

export default function HangoutConfirmation({ title, onClose, onConfirm, children }) {
  const id = useId();
  const dialog = useRef(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dark = useDarkMode();

  useLayoutEffect(() => {
    const node = dialog.current;
    const previous = document.activeElement;
    const locked = document.body.classList.contains("overflow-hidden");
    document.body.classList.add("overflow-hidden");
    node.showModal();
    return () => {
      node.close();
      if (!locked) document.body.classList.remove("overflow-hidden");
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  function dismiss() {
    if (!pending.current) onClose();
  }

  async function confirm() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (err) {
      setError(err.message || "Unable to complete this action.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby={id}
      className="col-11 col-sm-8 col-lg-5 col-xl-4 bg-body text-body border rounded-4 p-0 shadow"
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="modal-content text-break">
        <div className="modal-header p-3 border-bottom">
          <h2 id={id} className="modal-title fs-5">{title}</h2>
          <button type="button" className="btn-close ms-auto" aria-label="Close" disabled={busy} onClick={dismiss} />
        </div>
        <div className="modal-body p-3">
          {children}
          {error && <div role="alert" className="alert alert-secondary mt-3 mb-0">{error}</div>}
        </div>
        <div className="modal-footer flex-wrap gap-2 p-3 border-top">
          <button
            type="button"
            className={dark ? "btn btn-light" : "btn btn-dark"}
            disabled={busy}
            onClick={dismiss}
          >
            {onConfirm ? "Cancel" : "OK"}
          </button>
          {onConfirm && (
            <button type="button" className="btn btn-outline-danger text-wrap" disabled={busy} onClick={confirm}>
              {busy ? "Working..." : title}
            </button>
          )}
        </div>
      </div>
    </dialog>,
    document.body
  );
}
