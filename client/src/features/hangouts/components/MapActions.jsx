import { useDarkMode } from "../../../shared/ui/theme";

// src/components/hangouts/MapActions.jsx
export default function MapActions({ onRecenter, disabled }) {
  const dark = useDarkMode();
  return (
    <div className="d-flex">
      <button
        type="button"
        className={dark ? "btn btn-light rounded-pill shadow-sm" : "btn btn-dark rounded-pill shadow-sm"}
        onClick={(e) => {
          e.stopPropagation();
          onRecenter();
        }}
        disabled={disabled}
      >
        Recenter
      </button>
    </div>
  );
}
