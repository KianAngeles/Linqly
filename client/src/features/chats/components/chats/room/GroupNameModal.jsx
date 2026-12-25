import { useState } from "react";
import { SettingsDialog } from "./SettingsControls";

export default function GroupNameModal({ name, onSave, onClose, busy, error }) {
  const [draft, setDraft] = useState(name || "");
  return (
    <SettingsDialog title="Change group name" onClose={onClose} busy={busy} error={error}>
      <form className="d-flex flex-column gap-2" onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}>
        <input autoFocus className="form-control" aria-label="Group name" value={draft} onChange={(event) => setDraft(event.target.value)} />
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-dark">Save</button>
        </div>
      </form>
    </SettingsDialog>
  );
}
