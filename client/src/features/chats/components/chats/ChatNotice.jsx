const tones = {
  danger: "alert-danger",
  warning: "alert-warning",
  info: "alert-info",
  muted: "alert-secondary",
};

export default function ChatNotice({ tone = "muted", className = "", role, children }) {
  return (
    <div className={`alert ${tones[tone] || tones.muted} small py-1 px-2 mb-1 text-break ${className}`} role={role}>
      {children}
    </div>
  );
}
