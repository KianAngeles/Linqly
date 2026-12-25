import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

const placements = {
  left: "m-0 col-6 col-lg-5 h-100",
  right: "m-0 ms-auto col-6 col-lg-5 h-100",
  bottom: "m-0 mt-auto w-100 rounded-top-4",
};

export default function MapOverlayDrawer({ id, side = "left", open, title, onClose, children }) {
  const dialog = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const node = dialog.current;
    const previous = document.activeElement;
    const locked = document.body.classList.contains("overflow-hidden");
    document.body.classList.add("overflow-hidden");
    node.showModal();
    return () => {
      node.close();
      if (!locked) document.body.classList.remove("overflow-hidden");
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <dialog
      id={id}
      ref={dialog}
      aria-labelledby={titleId}
      className={`p-0 border-0 bg-body-tertiary text-body shadow mw-100 mh-100 d-flex flex-column ${placements[side]}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="d-flex align-items-center justify-content-between border-bottom bg-body p-3">
        <h2 id={titleId} className="h5 mb-0">{title}</h2>
        <button type="button" className="btn-close" aria-label="Close drawer" onClick={onClose} />
      </div>
      <div className="flex-grow-1 overflow-y-auto p-3">{children}</div>
    </dialog>,
    document.body
  );
}
