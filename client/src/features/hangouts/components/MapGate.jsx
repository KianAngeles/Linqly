import { useDarkMode } from "../../../shared/ui/theme";

export default function MapGate({ onLoadMap }) {
  const dark = useDarkMode();
  return (
    <div className="position-absolute top-50 start-50 translate-middle col-10 col-md-6 col-xl-4 rounded-4 text-center bg-body shadow-sm p-4">
      <div className="fw-bold mb-1">Map is paused</div>
      <div className="text-body-secondary small mb-3">
        Click to load the map only when you need it.
      </div>
      <button type="button" className={dark ? "btn btn-light" : "btn btn-dark"} onClick={onLoadMap}>
        Load map
      </button>
    </div>
  );
}
