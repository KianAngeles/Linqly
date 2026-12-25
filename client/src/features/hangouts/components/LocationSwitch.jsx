import { useId, useState } from "react";

export default function LocationSwitch({ checked, onChange, disabled, children }) {
  const id = useId();
  const [focused, setFocused] = useState(false);

  return (
    <div className="form-check form-switch my-1">
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={checked ? "form-check-input bg-dark border-secondary" : "form-check-input"}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      <label className={focused ? "form-check-label text-decoration-underline" : "form-check-label"} htmlFor={id}>
        {children}
      </label>
    </div>
  );
}
