import { useEffect, useRef, useState } from "react";
import { useDarkMode } from "../../../shared/ui/theme";

// The browser owns focus trapping, backdrop and Escape. React owns the draft and submission.
export default function ProfileDialog({
  title,
  onClose,
  onSave,
  saveLabel = "Save",
  dirty = false,
  children,
  customActions = false,
}) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [discard, setDiscard] = useState(false);
  const dark = useDarkMode();
  useEffect(() => {
    const element = dialog.current;
    const restore = document.activeElement;
    const locked = document.body.classList.contains("overflow-hidden");
    document.body.classList.add("overflow-hidden");
    element.showModal();
    return () => {
      element.close();
      if (!locked) document.body.classList.remove("overflow-hidden");
      if (restore?.isConnected) restore.focus();
    };
  }, []);
  function dismiss() {
    if (pending.current) return;
    if (dirty) {
      setDiscard(true);
      dialog.current.scrollTop = 0;
    } else onClose();
  }
  async function submit(value) {
    if (pending.current || discard || !onSave) return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      await onSave(value);
      onClose();
    } catch (e) {
      setError(e.message || "Unable to save changes.");
      dialog.current?.scrollTo(0, 0);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      className="col-11 col-md-8 col-lg-6 col-xl-5 bg-body text-body border rounded-4 shadow p-0 overflow-y-auto"
      onCancel={(e) => {
        e.preventDefault();
        if (discard) setDiscard(false);
        else dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <form
        className="modal-content border-0"
        onSubmit={(e) => {
          e.preventDefault();
          if (!customActions) submit();
        }}
      >
        <div className="modal-header sticky-top bg-body p-3 border-bottom">
          <h2 className="modal-title fs-5 text-break" id="dialog-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn-close ms-auto"
            aria-label="Close"
            disabled={saving}
            onClick={dismiss}
          />
        </div>
        <div className="modal-body p-3">
          {discard && (
            <div className="alert alert-secondary" role="alert">
              Discard unsaved changes?
              <div className="d-flex flex-wrap gap-2 mt-2">
                <button
                  type="button"
                  className="btn border border-secondary text-body focus-ring focus-ring-secondary"
                  onClick={() => setDiscard(false)}
                >
                  Keep editing
                </button>
                <button type="button" className="btn btn-dark border-secondary" onClick={onClose}>
                  Discard
                </button>
              </div>
            </div>
          )}
          {error && (
            <div role="alert" className="alert alert-secondary text-break">
              {error}
            </div>
          )}
          <fieldset disabled={saving || discard} className="d-flex flex-column gap-3">
            {typeof children === "function" ? children({ saving, submit }) : children}
          </fieldset>
        </div>
        {!customActions && (
          <div className="modal-footer sticky-bottom bg-body p-3 border-top gap-2">
            <button
              type="button"
              className="btn border border-secondary text-body focus-ring focus-ring-secondary"
              disabled={saving}
              onClick={onClose}
            >
              {onSave ? "Cancel" : "OK"}
            </button>
            {onSave && (
              <button
                className={dark ? "btn btn-light" : "btn btn-dark"}
                disabled={saving || discard}
                type="submit"
              >
                {saving ? "Saving..." : saveLabel}
              </button>
            )}
          </div>
        )}
      </form>
    </dialog>
  );
}
