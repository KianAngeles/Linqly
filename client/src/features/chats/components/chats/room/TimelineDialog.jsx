import { useEffect, useId, useRef } from "react";

export default function TimelineDialog({ title, onClose, children }) {
  const dialog = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="col-11 col-sm-7 col-lg-4 p-0 rounded-3 border bg-body text-body shadow"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="modal-content p-3 gap-3">
        <header className="d-flex align-items-center justify-content-between gap-2">
          <h2 id={titleId} className="h5 mb-0 text-break">{title}</h2>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  );
}
