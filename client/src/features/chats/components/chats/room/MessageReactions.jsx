import { useState } from "react";
import { MessageAvatar } from "./MessageList";
import TimelineDialog from "./TimelineDialog";

export default function MessageReactions({ reactionsSummary, onOpenReactions }) {
  const totalCount = reactionsSummary.reduce((sum, [, count]) => sum + (count || 0), 0);
  const content = (
    <>
      {reactionsSummary.map(([emoji]) => <span key={emoji}>{emoji}</span>)}
      <span className="fw-semibold">{totalCount}</span>
    </>
  );
  const classes = "d-inline-flex flex-wrap align-items-center gap-1 rounded-pill px-2 py-0 small";
  return onOpenReactions ? (
    <button type="button" className={`btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary ${classes}`} onClick={onOpenReactions} aria-label={`View ${totalCount} reactions`}>
      {content}
    </button>
  ) : (
    <span className={`border bg-body-tertiary ${classes}`}>{content}</span>
  );
}

export function ReactionDetails({ reactions, memberDirectory, resolveAvatarUrl, onClose }) {
  const [emoji, setEmoji] = useState(null);
  const counts = new Map();
  for (const reaction of reactions) {
    if (reaction.emoji) counts.set(reaction.emoji, (counts.get(reaction.emoji) || 0) + 1);
  }
  const filtered = emoji ? reactions.filter((reaction) => reaction.emoji === emoji) : reactions;
  const tab = (value, label) => (
    <button key={value || "all"} type="button" className={`btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary ${emoji === value ? "bg-body-secondary" : ""}`} aria-pressed={emoji === value} onClick={() => setEmoji(value)}>
      {label}
    </button>
  );
  return (
    <TimelineDialog title="Message reactions" onClose={onClose}>
        <div className="d-flex flex-wrap gap-2" role="group" aria-label="Filter reactions">
          {tab(null, "All")}
          {[...counts].map(([value, count]) => tab(value, `${value} ${count}`))}
        </div>
        {filtered.length === 0 ? <p className="small text-body-secondary mb-0">No reactions yet.</p> : (
          <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
            {filtered.map(({ userId, emoji: value }, index) => {
              const member = memberDirectory.get(String(userId));
              const name = member?.username || "Unknown";
              return (
                <li key={`${userId}-${value}-${index}`} className="d-flex align-items-center gap-2">
                  <MessageAvatar src={resolveAvatarUrl(member?.avatarUrl || "")} name={name} size={28} />
                  <span className="text-break flex-grow-1">{name}</span>
                  <span>{value}</span>
                </li>
              );
            })}
          </ul>
        )}
    </TimelineDialog>
  );
}
