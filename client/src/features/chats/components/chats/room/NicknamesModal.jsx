import { useState } from "react";
import { MessageAvatar } from "./MessageList";
import { SettingsDialog } from "./SettingsControls";

export default function NicknamesModal({
  nicknameMembers, nicknamesMap, onSaveNickname, onClose, resolveAvatarUrl, busy, error, clearError,
}) {
  const [editing, setEditing] = useState(null);
  return (
    <SettingsDialog title="Edit nicknames" busy={busy} error={error} onClose={onClose}>
      {nicknameMembers.map((member) => {
        const current = String(nicknamesMap[member.id] || "");
        return (
          <div key={member.id} className="d-flex align-items-start gap-2 border-bottom pb-2">
            <MessageAvatar src={resolveAvatarUrl(member.avatarUrl)} name={member.username} />
            <div className="flex-grow-1 overflow-hidden text-break">
              <div className="fw-semibold">{member.username}</div>
              {editing?.id === member.id ? (
                <form className="d-flex flex-column gap-2" onSubmit={async (event) => {
                  event.preventDefault();
                  if (await onSaveNickname(member.id, editing.value)) setEditing(null);
                }}>
                  <input
                    autoFocus
                    className="form-control form-control-sm"
                    aria-label={`Nickname for ${member.username}`}
                    value={editing.value}
                    onChange={(event) => setEditing({ ...editing, value: event.target.value })}
                  />
                  <div className="d-flex flex-wrap gap-2">
                    <button type="submit" className="btn btn-sm btn-dark">Save</button>
                    <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => {
                      clearError();
                      setEditing(null);
                    }}>Cancel</button>
                  </div>
                </form>
              ) : <div className="small text-body-secondary">{current || "Set nickname"}</div>}
            </div>
            {editing?.id !== member.id && (
              <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" aria-label={`Edit nickname for ${member.username}`} onClick={() => {
                clearError();
                setEditing({ id: member.id, value: current });
              }}>Edit</button>
            )}
          </div>
        );
      })}
    </SettingsDialog>
  );
}
