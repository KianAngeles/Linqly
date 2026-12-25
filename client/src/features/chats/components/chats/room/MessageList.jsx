import { useState } from "react";

export function MessageAvatar({ src, name, size = 32, label, visible = true }) {
  const [failed, setFailed] = useState("");
  const classes = "rounded-circle flex-shrink-0";
  if (visible && src && src !== failed) {
    return <img src={src} width={size} height={size} alt={label || ""} title={label} className={`${classes} object-fit-cover`} onError={() => setFailed(src)} />;
  }
  return (
    <svg width={size} height={size} className={`${classes} bg-body-secondary ${visible ? "" : "invisible"}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {label && <title>{label}</title>}
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor" className="small fw-semibold">
        {String(name || "").trim().charAt(0).toUpperCase() || "?"}
      </text>
    </svg>
  );
}

export function MessageEntry({ id, highlighted, timestamp, children }) {
  return (
    <div data-message-id={id} className={highlighted ? "bg-body-secondary rounded-3" : undefined}>
      {timestamp && <p className="text-center text-body-secondary small my-2">{timestamp}</p>}
      {children}
    </div>
  );
}

export function EmptyTimeline({ avatar, name, handle, children }) {
  return (
    <div className="d-flex flex-column align-items-center gap-1 text-center text-break py-3">
      <MessageAvatar src={avatar} name={name} size={72} />
      <div className="fw-semibold">{name}</div>
      <div className="small text-body-secondary">@{handle || "user"}</div>
      {children}
    </div>
  );
}

export default function MessageList({ items }) {
  return <div className="d-flex flex-column gap-1">{items}</div>;
}
