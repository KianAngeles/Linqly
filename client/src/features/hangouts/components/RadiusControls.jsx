import { useId } from "react";

export default function RadiusControls({ radiusMeters, onChangeRadius }) {
  const id = useId();
  const distance = (radiusMeters / 1000).toFixed(1);
  return (
    <div className="bg-body rounded-3 px-3 py-2 shadow-sm">
      <label className="fw-semibold small" htmlFor={id}>
        Radius <span className="text-body-secondary">{distance} km</span>
      </label>
      <input
        id={id}
        className="form-range"
        type="range"
        min="1000"
        max="30000"
        step="500"
        aria-valuetext={distance + " km"}
        value={radiusMeters}
        onChange={onChangeRadius}
      />
    </div>
  );
}
