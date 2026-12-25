import { useState } from "react";
import { useDarkMode } from "../../../shared/ui/theme";

export function AuthNotice({ children, error = false }) {
  return (
    <div
      role={error ? "alert" : "status"}
      className="alert alert-secondary text-body bg-body-tertiary border text-break"
    >
      {error && <strong>Error. </strong>}
      {children}
    </div>
  );
}

export function AuthField({ id, label, feedback, type = "text", children, ...props }) {
  const [visible, setVisible] = useState(false);
  const dark = useDarkMode();
  const password = type === "password";
  const invalid = feedback?.type === "error";
  const fieldProps = {
    ...props,
    id,
    "aria-invalid": invalid,
    "aria-describedby": feedback ? `${id}-feedback` : undefined,
  };

  return (
    <div className="mb-3">
      <label className="form-label fw-semibold" htmlFor={id}>{label}</label>
      {children ? (
        <select className="form-select py-2" {...fieldProps}>{children}</select>
      ) : (
        <div className={password ? "input-group" : undefined}>
          <input
            type={password && visible ? "text" : type}
            className="form-control py-2"
            {...fieldProps}
          />
          {password && (
            <button
              type="button"
              className={dark ? "btn btn-outline-light border" : "btn btn-outline-dark border"}
              onClick={() => setVisible((prev) => !prev)}
              aria-controls={id}
              aria-label={visible ? "Hide password" : "Show password"}
              disabled={props.disabled}
            >
              {visible ? "Hide" : "Show"}
            </button>
          )}
        </div>
      )}
      <div id={`${id}-feedback`} aria-live="polite">
        {feedback && (
          <div className={invalid ? "invalid-feedback d-block text-body fw-semibold" : "form-text text-body-secondary"}>
            {invalid && <span className="visually-hidden">Error. </span>}
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthForm({ onSubmit, submitLabel, disabled = false, children }) {
  const dark = useDarkMode();
  const [pending, setPending] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      await onSubmit(event);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={pending}>
      {children}
      <button
        type="submit"
        className={`btn ${dark ? "btn-light" : "btn-dark"} w-100 py-3 rounded-3 fw-semibold`}
        disabled={disabled || pending}
      >
        {pending && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
        {submitLabel}
      </button>
    </form>
  );
}
