import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dayjs from "dayjs";
import { useDarkMode } from "../../../shared/ui/theme";

const localFormat = "YYYY-MM-DDTHH:mm";

function readStart(value, original) {
  if (!value) throw new Error("Start time is required.");
  // Keep sub-minute precision and the original offset during a repeated DST hour.
  if (original?.isValid() && original.format(localFormat) === value) return original;
  const start = dayjs(value);
  // A nonexistent spring-forward time would otherwise roll forward silently.
  if (!start.isValid() || start.format(localFormat) !== value) {
    throw new Error("Choose a valid local date and time.");
  }
  if (start.minute() % 5) throw new Error("Choose a start time in 5-minute increments.");
  return start;
}

function Setting({ id, label, checked, onChange, children }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="form-check form-switch">
      <input
        id={id}
        className={checked ? "form-check-input bg-dark border-secondary" : "form-check-input"}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        aria-describedby={id + "-hint"}
      />
      <label className={focused ? "fw-semibold text-decoration-underline" : "fw-semibold"} htmlFor={id}>
        {label}
      </label>
      <div id={id + "-hint"} className="small text-body-secondary">{children}</div>
    </div>
  );
}

export default function HangoutModal({ isEditing, formState, onClose, onSubmit, onChangeField }) {
  const dark = useDarkMode();
  const dialog = useRef(null);
  const body = useRef(null);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState("");
  const original = formState.startsAt;
  const openJoin = formState.anyoneCanJoin !== false;
  const [minimum] = useState(() => {
    if (isEditing) return undefined;
    const now = dayjs();
    return now.add(5 - now.minute() % 5, "minute").format(localFormat);
  });

  useLayoutEffect(() => {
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
    if (!dirty) return onClose();
    setDiscard(true);
    body.current.scrollTop = 0;
  }

  async function submit(e) {
    e.preventDefault();
    if (pending.current || discard) return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      if (!formState.title.trim()) throw new Error("Title is required.");
      const start = readStart(e.currentTarget.elements.startsAt.value, original);
      if (!isEditing && start.isBefore(dayjs())) {
        throw new Error("Start time cannot be in the past.");
      }
      await onSubmit(start);
    } catch (err) {
      setError(err.message || "Failed to create hangout.");
      body.current?.scrollTo(0, 0);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="hangout-title"
      className="col-11 col-md-9 col-lg-7 col-xl-6 col-xxl-5 bg-body text-body border rounded-4 shadow p-0 d-flex flex-column overflow-hidden"
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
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
        className="modal-content border-0 d-flex flex-column overflow-hidden"
        onSubmit={submit}
        onChange={() => {
          setDirty(true);
          setError("");
        }}
      >
        <div className="modal-header flex-shrink-0 bg-body p-3 border-bottom">
          <h2 id="hangout-title" className="modal-title fs-5">
            {isEditing ? "Edit Hangout" : "Create Hangout"}
          </h2>
          <button type="button" className="btn-close ms-auto" aria-label="Close" disabled={saving} onClick={dismiss} />
        </div>
        <div ref={body} className="modal-body overflow-y-auto p-3 p-sm-4">
          {discard && (
            <div className="alert alert-secondary" role="alert">
              Discard unsaved changes?
              <div className="d-flex flex-wrap gap-2 mt-2">
                <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => setDiscard(false)}>
                  Keep editing
                </button>
                <button type="button" className="btn btn-dark border-secondary" onClick={onClose}>Discard</button>
              </div>
            </div>
          )}
          {error && <div role="alert" className="alert alert-secondary text-break">{error}</div>}
          <fieldset className="row g-3" disabled={saving || discard}>
            <div className="col-12">
              <label className="form-label" htmlFor="hangout-name">Title</label>
              <input
                id="hangout-name" className="form-control" required maxLength={60}
                value={formState.title} onChange={(e) => onChangeField("title", e.target.value)}
              />
            </div>
            <div className="col-12">
              <label className="form-label" htmlFor="hangout-description">Description</label>
              <textarea
                id="hangout-description" className="form-control" rows={3} maxLength={280}
                value={formState.description} onChange={(e) => onChangeField("description", e.target.value)}
              />
            </div>
            <div className="col-12 col-sm-7">
              <label className="form-label" htmlFor="hangout-start">Starts At</label>
              <input
                id="hangout-start" name="startsAt" type="datetime-local" className="form-control"
                defaultValue={original?.isValid() ? original.format(localFormat) : ""}
                min={minimum} step={isEditing ? 60 : 300}
                aria-describedby="start-hint" aria-required="true"
              />
              <div id="start-hint" className="form-text">Local time, in 5-minute increments.</div>
            </div>
            <div className="col-12 col-sm-5">
              <label className="form-label" htmlFor="hangout-duration">Duration (minutes)</label>
              <input
                id="hangout-duration" className="form-control" type="number" min="15" max="720" step="5" required
                value={formState.durationMinutes} onChange={(e) => onChangeField("durationMinutes", e.target.value)}
              />
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label" htmlFor="hangout-visibility">Visibility</label>
              <select
                id="hangout-visibility" className="form-select"
                value={formState.visibility} onChange={(e) => onChangeField("visibility", e.target.value)}
              >
                <option value="friends">Friends only</option>
                <option value="public">Public</option>
              </select>
            </div>
            <div className="col-12 col-sm-6">
              <label className="form-label" htmlFor="hangout-limit">Max Attendees (optional)</label>
              <input
                id="hangout-limit" className="form-control" type="number" min="1"
                value={formState.maxAttendees} onChange={(e) => onChangeField("maxAttendees", e.target.value)}
              />
            </div>
            <div className="col-12">
              <h3 className="fs-6 border-top pt-3">Hangout Settings</h3>
              <Setting
                id="anyone-can-join-toggle" label="Anyone can join without approval"
                checked={openJoin} onChange={(value) => onChangeField("anyoneCanJoin", value)}
              >
                {openJoin ? "Anyone can join immediately." : "Users must request to join. You approve or decline requests."}
              </Setting>
            </div>
            {!isEditing && (
              <div className="col-12">
                <Setting
                  id="create-group-chat-toggle" label="Create group chat"
                  checked={formState.createGroupChat !== false} onChange={(value) => onChangeField("createGroupChat", value)}
                >
                  Automatically creates a group chat and adds all participating members.
                </Setting>
              </div>
            )}
          </fieldset>
        </div>
        <div className="modal-footer flex-shrink-0 bg-body border-top p-3 gap-2">
          <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" disabled={saving || discard} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={dark ? "btn btn-light" : "btn btn-dark"} disabled={saving || discard}>
            {saving ? "Saving..." : isEditing ? "Save changes" : "Create"}
          </button>
        </div>
      </form>
    </dialog>,
    document.body
  );
}
