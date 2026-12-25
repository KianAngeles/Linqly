import { useEffect, useRef, useState } from "react";

const states = ["collapsed", "mid", "full"];

export default function HangoutSheet({ summary, children }) {
  const sheet = useRef(null);
  const handle = useRef(null);
  const [state, setState] = useState("collapsed");
  const [dragHeight, setDragHeight] = useState(null);
  const [bounds, setBounds] = useState(null);
  const expanded = state !== "collapsed";

  useEffect(() => {
    const container = sheet.current.parentElement;
    function measure() {
      const available = container.clientHeight;
      const viewport = window.visualViewport?.height || window.innerHeight;
      const collapsed = Math.min(72, available);
      // Leave the Mapbox navigation controls and attribution visible above the list.
      const full = Math.max(collapsed, Math.min(available - 112, Math.round(viewport * 0.85)));
      const mid = Math.max(collapsed, Math.min(full - 40, Math.round(viewport * 0.45)));
      setDragHeight(null);
      setBounds({ collapsed, mid, full });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    window.visualViewport?.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    if (!bounds) return;
    const button = handle.current;
    const node = sheet.current;
    let start = null;
    let height = null;
    let suppressClick = false;

    function begin(event) {
      if (event.button > 0 || event.touches?.length > 1) return;
      suppressClick = false;
      start = { y: (event.touches?.[0] || event).clientY, height: node.clientHeight };
    }

    function move(event) {
      if (!start) return;
      const delta = start.y - (event.touches?.[0] || event).clientY;
      if (height === null && Math.abs(delta) < 8) return;
      if (event.cancelable) event.preventDefault();
      height = Math.max(bounds.collapsed, Math.min(bounds.full, start.height + delta));
      setDragHeight(height);
    }

    function finish() {
      start = null;
      if (height === null) return;
      const distance = (key) => Math.abs(bounds[key] - height);
      setState(states.reduce((a, b) => distance(a) <= distance(b) ? a : b));
      height = null;
      setDragHeight(null);
      suppressClick = true;
    }

    function cycle(event) {
      if (!suppressClick || event.detail === 0) {
        setState((current) => states[(states.indexOf(current) + 1) % states.length]);
      }
      suppressClick = false;
    }

    // Only cancel non-passive touch movement on the grip. Map and list gestures stay native.
    const controller = new AbortController();
    const { signal } = controller;
    button.addEventListener("mousedown", begin, { signal });
    window.addEventListener("mousemove", move, { signal });
    window.addEventListener("mouseup", finish, { signal });
    button.addEventListener("touchstart", begin, { signal });
    button.addEventListener("touchmove", move, { passive: false, signal });
    button.addEventListener("touchend", finish, { signal });
    button.addEventListener("touchcancel", finish, { signal });
    button.addEventListener("click", cycle, { signal });
    return () => controller.abort();
  }, [bounds]);

  return (
    <section
      ref={sheet}
      aria-label="Hangouts list"
      data-snap={state}
      className="position-relative flex-shrink-0 w-100 z-2 bg-body-tertiary rounded-top-4 shadow d-flex flex-column overflow-hidden"
      style={{ height: dragHeight ?? bounds?.[state] }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setState("collapsed");
          handle.current.focus();
        }
      }}
    >
      <button
        ref={handle}
        type="button"
        className="focus-ring focus-ring-secondary btn bg-body text-body rounded-0 d-flex flex-column flex-shrink-0 gap-1 py-3 user-select-none"
        aria-expanded={expanded}
        aria-description="Use the up and down arrows to resize the list."
        aria-label={state === "full" ? "Collapse hangouts list" : "Expand hangouts list"}
        onKeyDown={(event) => {
          const direction = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
          if (!direction) return;
          event.preventDefault();
          setState(states[states.indexOf(state) + direction] || state);
        }}
      >
        <span className="border-top border-secondary border-4 rounded-pill px-4" aria-hidden="true" />
        <span className="small">{summary}</span>
      </button>
      {(expanded || dragHeight !== null) && (
        <div className="overflow-y-auto p-2">{children}</div>
      )}
    </section>
  );
}
