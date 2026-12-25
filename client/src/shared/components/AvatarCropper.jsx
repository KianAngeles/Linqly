import { useEffect, useRef, useState } from "react";
import { useDarkMode } from "../ui/theme";

function clampOffset(offset, width, height, size) {
  const maxX = Math.max(0, (width - size) / 2);
  const maxY = Math.max(0, (height - size) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, offset.x)),
    y: Math.max(-maxY, Math.min(maxY, offset.y)),
  };
}

export default function AvatarCropper({
  image,
  saving,
  onCancel,
  onConfirm,
  size = 256,
  circularExport = true,
}) {
  const dark = useDarkMode();
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const minScale = size / Math.min(image.naturalWidth, image.naturalHeight);
  const width = image.naturalWidth * minScale * zoom;
  const height = image.naturalHeight * minScale * zoom;

  useEffect(() => {
    const canvas = canvasRef.current;
    // Keep a touch drag on the preview from scrolling the surrounding form.
    const preventScroll = (event) => event.preventDefault();
    canvas.addEventListener("touchstart", preventScroll, { passive: false });
    return () => canvas.removeEventListener("touchstart", preventScroll);
  }, []);

  useEffect(() => {
    // Draw at export resolution so the preview and uploaded PNG use the same crop.
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    if (circularExport) {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.drawImage(
      image,
      (size - width) / 2 + offset.x,
      (size - height) / 2 + offset.y,
      width,
      height,
    );
    ctx.restore();
  }, [image, width, height, offset, size, circularExport]);

  function startDrag(event) {
    if (saving || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ratio: size / event.currentTarget.getBoundingClientRect().width,
      offset,
    };
  }

  function moveDrag(event) {
    const drag = dragRef.current;
    if (saving || drag?.id !== event.pointerId) return;
    setOffset(
      clampOffset(
        {
          x: drag.offset.x + (event.clientX - drag.x) * drag.ratio,
          y: drag.offset.y + (event.clientY - drag.y) * drag.ratio,
        },
        width,
        height,
        size,
      ),
    );
  }

  function moveByKey(event) {
    const step = event.shiftKey ? 10 : 1;
    const moves = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (saving || !moves[event.key]) return;
    event.preventDefault();
    const [dx, dy] = moves[event.key];
    setOffset(clampOffset({ x: offset.x + dx, y: offset.y + dy }, width, height, size));
  }

  function changeZoom(event) {
    const next = Number(event.target.value);
    setOffset(clampOffset(offset, (width * next) / zoom, (height * next) / zoom, size));
    setZoom(next);
  }

  return (
    <section
      className="bg-body-tertiary border rounded-3 p-2 p-sm-3 mb-3 text-center"
      aria-label="Crop avatar"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !saving) onCancel();
      }}
    >
      <h5 className="fs-6 fw-semibold">Crop avatar</h5>
      <p className="small text-body-secondary mb-3" id="crop-help">
        Drag the photo or use the arrow keys to reposition it.
      </p>
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="d-block mx-auto mw-100 h-auto rounded-circle bg-body-secondary user-select-none"
        aria-label="Crop preview"
        aria-describedby="crop-help"
        tabIndex={0}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onLostPointerCapture={() => {
          dragRef.current = null;
        }}
        onKeyDown={moveByKey}
      />
      <div className="col-12 col-md-8 mx-auto my-3">
        <label htmlFor="avatar-zoom" className="form-label">
          Zoom {Math.round(zoom * 100)}%
        </label>
        <div className="position-relative d-flex">
          <input
            id="avatar-zoom"
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            aria-valuetext={`${Math.round(zoom * 100)}%`}
            onChange={changeZoom}
            className="form-range focus-ring focus-ring-secondary rounded"
            disabled={saving}
          />
          {/* The native slider handles input. Match its 1rem thumb with a neutral indicator. */}
          <div
            className="position-absolute w-100 h-100 bg-body-tertiary px-2 pe-none"
            aria-hidden="true"
          >
            <svg width="100%" height="100%" className="overflow-visible">
              <line x1="0" x2="100%" y1="50%" y2="50%" stroke="currentColor" strokeWidth="2" />
              <circle cx={`${(zoom - 1) * 50}%`} cy="50%" r="0.5rem" fill="currentColor" />
            </svg>
          </div>
        </div>
      </div>
      <div className="d-flex flex-wrap justify-content-center gap-2">
        <button
          type="button"
          className={
            dark ? "btn btn-outline-light border-light" : "btn btn-outline-dark border-dark"
          }
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="button"
          className={dark ? "btn btn-light" : "btn btn-dark"}
          onClick={() => onConfirm(canvasRef.current)}
          disabled={saving}
        >
          {saving ? "Saving..." : "Confirm"}
        </button>
      </div>
    </section>
  );
}
