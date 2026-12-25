const MODES = [
  { value: "archive", label: "Archive" },
  { value: "requests", label: "Requests" },
];

export default function ChatModeToggle({ mode, onModeChange }) {
  return (
    <div className="btn-group w-100" role="group" aria-label="Chat mode switcher">
      {MODES.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          className={`btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary text-wrap w-50 ${mode === value ? "bg-body-secondary" : ""}`}
          aria-pressed={mode === value}
          onClick={() => onModeChange(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
