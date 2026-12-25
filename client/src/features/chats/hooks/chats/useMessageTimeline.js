import { useEffect, useLayoutEffect, useRef, useState } from "react";

function findRow(viewport, id) {
  return id == null ? null : viewport.querySelector(`[data-message-id="${CSS.escape(String(id))}"]`);
}

function rememberAnchor(viewport) {
  const top = viewport.getBoundingClientRect().top;
  for (const row of viewport.querySelectorAll("[data-message-id]")) {
    const bounds = row.getBoundingClientRect();
    if (bounds.bottom > top) {
      return { id: row.dataset.messageId, offset: bounds.top - top };
    }
  }
  return null;
}

export default function useMessageTimeline({ scope, messages, active = true, onReachTop, onBottomChange }) {
  const viewportRef = useRef(null);
  const position = useRef(null);
  const timer = useRef(null);
  const [highlight, setHighlight] = useState(null);
  const firstId = messages[0]?.id || messages[0]?._id;

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!active || !viewport) return;
    if (position.current?.scope !== scope) {
      position.current = { scope, atBottom: true, reachedTop: false };
      onBottomChange?.(true);
    }
    const saved = position.current;
    if (saved.atBottom) {
      viewport.scrollTop = viewport.scrollHeight;
    } else if (saved.viewport !== viewport && saved.firstId === firstId) {
      viewport.scrollTop = saved.scrollTop || 0;
    } else if (saved.firstId !== firstId) {
      const row = findRow(viewport, saved.anchor?.id);
      if (row) {
        viewport.scrollTop += row.getBoundingClientRect().top - viewport.getBoundingClientRect().top - saved.anchor.offset;
      } else if (saved.viewport !== viewport) {
        viewport.scrollTop = saved.scrollTop || 0;
      }
    }
    saved.firstId = firstId;
    saved.viewport = viewport;
    saved.anchor = rememberAnchor(viewport);
    saved.scrollTop = viewport.scrollTop;
  });

  // The composer changes height independently when previews or a recording appear.
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!active || !viewport) return;
    const observer = new ResizeObserver(() => {
      const saved = position.current;
      if (!saved || saved.viewport !== viewport) return;
      if (saved.atBottom) viewport.scrollTop = viewport.scrollHeight;
      else viewport.scrollTop = saved.scrollTop;
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [active, scope]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function onScroll(event) {
    const viewport = event.currentTarget;
    const saved = position.current;
    if (!saved || saved.scope !== scope) return;
    saved.atBottom = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 24;
    saved.anchor = rememberAnchor(viewport);
    saved.scrollTop = viewport.scrollTop;
    onBottomChange?.(saved.atBottom);
    if (viewport.scrollTop <= 24) {
      if (!saved.reachedTop) {
        saved.reachedTop = true;
        onReachTop?.();
      }
    } else {
      saved.reachedTop = false;
    }
  }

  function jumpToMessage(id) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const row = findRow(viewport, id);
    if (!row) return;
    if (position.current) {
      position.current.atBottom = false;
      position.current.reachedTop = true;
    }
    onBottomChange?.(false);
    const bounds = row.getBoundingClientRect();
    viewport.scrollTop += bounds.top - viewport.getBoundingClientRect().top - (viewport.clientHeight - bounds.height) / 2;
    clearTimeout(timer.current);
    setHighlight({ id: String(id), scope });
    timer.current = setTimeout(() => setHighlight(null), 1600);
  }

  return { viewportRef, onScroll, jumpToMessage, highlightedId: highlight?.scope === scope ? highlight.id : null };
}
