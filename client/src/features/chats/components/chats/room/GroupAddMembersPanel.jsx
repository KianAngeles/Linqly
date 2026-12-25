import { useState } from "react";
import { MessageAvatar } from "./MessageList";

export default function GroupAddMembersPanel({ friends, existingMembers = [], resolveAvatarUrl, onAddMember, onClose }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const query = search.trim().toLowerCase();
  const normalize = (items) => items.map((item) => item.user || item)
    .filter((member) => member?.id || member?._id)
    .map((member) => ({ ...member, id: String(member.id || member._id) }));
  const existing = normalize(existingMembers);
  const existingIds = new Set(existing.map((member) => member.id));
  const matches = (member) => (member.username || "").toLowerCase().includes(query);
  const available = normalize(friends).filter((member) => !existingIds.has(member.id) && matches(member));

  function toggle(member) {
    setSelected((prev) => prev.some((item) => item.id === member.id)
      ? prev.filter((item) => item.id !== member.id) : [...prev, member]);
  }

  async function submit() {
    if (submitting || !selected.length) return;
    setSubmitting(true);
    try {
      for (const member of selected) {
        if (!(await onAddMember(member))) return;
        setSelected((prev) => prev.filter((item) => item.id !== member.id));
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  function identity(member) {
    return (
      <>
        <MessageAvatar src={resolveAvatarUrl(member.avatarUrl)} name={member.username} size={28} />
        <span className="flex-grow-1 text-break">{member.username || "Unknown"}</span>
      </>
    );
  }

  return (
    <>
      <input type="search" aria-label="Search friends" className="form-control" placeholder="Search friends" value={search} onChange={(event) => setSearch(event.target.value)} />
      <h3 className="h6 mb-0">Selected</h3>
      <div className="d-flex flex-wrap gap-1">
        {selected.length === 0 && <span className="small text-body-secondary">No selected members yet.</span>}
        {selected.map((member) => (
          <button key={member.id} type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-break text-wrap" onClick={() => toggle(member)} aria-label={`Remove ${member.username}`}>
            {member.username} ×
          </button>
        ))}
      </div>
      <h3 className="h6 mb-0">Added Members</h3>
      <div className="list-group">
        {!existing.some(matches) && <span className="small text-body-secondary">No added members found.</span>}
        {existing.filter(matches).map((member) => (
          <div key={member.id} className="list-group-item d-flex gap-2 align-items-center small">
            {identity(member)} <span className="badge text-bg-secondary">Added</span>
          </div>
        ))}
      </div>
      <h3 className="h6 mb-0">Suggested Friends</h3>
      <div className="list-group">
        {!available.length && <span className="small text-body-secondary">No friends found.</span>}
        {available.map((member) => {
          const checked = selected.some((item) => item.id === member.id);
          return (
            <button key={member.id} type="button" className={`list-group-item list-group-item-action d-flex gap-2 align-items-center small ${checked ? "bg-body-secondary" : ""}`} aria-pressed={checked} onClick={() => toggle(member)}>
              {identity(member)} <span>{checked ? "Selected" : "Add"}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn-dark sticky-bottom" onClick={submit} disabled={submitting || !selected.length}>Add people</button>
    </>
  );
}
