import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import mapboxgl from "mapbox-gl";
import { useDarkMode } from "../../../shared/ui/theme";

const token = import.meta.env.VITE_MAPBOX_TOKEN;
const lightStyle = "mapbox://styles/mapbox/light-v11";
const darkStyle = "mapbox://styles/mapbox/dark-v11";

const dot = "d-inline-block rounded-circle border shadow-sm p-1 ";
const pins = {
  you: dot + "bg-white border-dark border-2",
  idle: dot + "bg-secondary border-light",
  ongoing: dot + "bg-black border-light border-3",
  "starting-soon": dot + "bg-secondary border-light border-3",
};

function MapCanvas({ coords, hangouts, getStatus, styleUrl }) {
  const container = useRef(null);
  const instance = useRef(null);
  const currentStyle = useRef(styleUrl);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    mapboxgl.accessToken = token;
    let map;
    const ready = () => setStatus("ready");
    const failed = () => {
      if (!map?.isStyleLoaded()) setStatus("error");
    };
    // Wait for the grid to lay out before Mapbox measures the preview.
    const frame = requestAnimationFrame(() => {
      try {
        map = new mapboxgl.Map({
          container: container.current,
          style: currentStyle.current,
          center: [coords.lng, coords.lat],
          zoom: 12,
          interactive: false,
          attributionControl: true,
          // Observe the container instead of also listening for window resizes.
          trackResize: false,
        });
      } catch {
        setStatus("error");
        return;
      }
      instance.current = map;
      map.on("style.load", ready);
      map.on("error", failed);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (!map) return;
      map.off("style.load", ready);
      map.off("error", failed);
      instance.current = null;
      map.remove();
    };
  }, [coords]);

  useEffect(() => {
    const map = instance.current;
    if (currentStyle.current === styleUrl) return;
    currentStyle.current = styleUrl;
    map?.setStyle(styleUrl);
  }, [styleUrl]);

  useEffect(() => {
    const map = instance.current;
    if (!map || status !== "ready") return;
    const center = [coords.lng, coords.lat];
    const bounds = new mapboxgl.LngLatBounds(center, center);
    const markers = [];
    function addMarker(point, status, title) {
      const element = document.createElement("div");
      element.className = pins[status];
      element.title = title;
      markers.push(new mapboxgl.Marker({ element }).setLngLat(point).addTo(map));
      bounds.extend(point);
    }
    addMarker(center, "you", "You");
    for (const hangout of hangouts.slice(0, 24)) {
      const point = hangout.location?.coordinates;
      if (!Array.isArray(point) || point.length < 2) continue;
      const position = point.slice(0, 2).map(Number);
      if (position.every(Number.isFinite)) {
        addMarker(position, getStatus(hangout), hangout.title || "Hangout");
      }
    }
    function fitPreview() {
      map.resize();
      if (markers.length > 1) {
        map.fitBounds(bounds, { padding: 44, maxZoom: 14, duration: 0 });
      } else {
        map.jumpTo({ center, zoom: 12 });
      }
    }
    const observer = new ResizeObserver(fitPreview);
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      markers.forEach((marker) => marker.remove());
    };
  }, [coords, hangouts, getStatus, status]);

  return (
    <>
      <div ref={container} className="position-absolute top-0 start-0 w-100 h-100" />
      {status !== "ready" && (
        <div
          role={status === "error" ? "alert" : "status"}
          className="position-absolute top-50 start-50 translate-middle text-center p-2 bg-body rounded"
        >
          {status === "error" ? "Map preview unavailable." : "Loading map..."}
        </div>
      )}
    </>
  );
}

export default function HomeMapPreview({
  coords,
  locationLoading,
  hangouts,
  getStatus,
  activeCount,
  radius,
}) {
  const dark = useDarkMode();
  const navigate = useNavigate();
  const open = () => navigate("/app/map");

  return (
    <section className="card bg-body shadow-none rounded-4 p-3 h-100">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h2 className="h5 fw-semibold mb-0">Nearby Snapshot</h2>
        <span className="badge rounded-pill bg-body-secondary text-body">
          {activeCount} active &bull; {radius}km
        </span>
      </div>
      <div className="ratio ratio-4x3 flex-grow-1 rounded-3 overflow-hidden bg-body-tertiary">
        <div
          onClick={(event) => {
            // Leave Mapbox attribution links and controls to the vendor.
            if (!event.target.closest("a, button, summary")) open();
          }}
        >
          {!token || !coords ? (
            <div
              className="d-flex h-100 align-items-center justify-content-center text-center text-break p-3"
              role="status"
            >
              <span>
                {!token ? (
                  <>
                    Missing Mapbox token. Set <code>VITE_MAPBOX_TOKEN</code>.
                  </>
                ) : locationLoading ? (
                  "Locating..."
                ) : (
                  "Share your location to see the map."
                )}
              </span>
            </div>
          ) : (
            <MapCanvas
              coords={coords}
              hangouts={hangouts}
              getStatus={getStatus}
              styleUrl={dark ? darkStyle : lightStyle}
            />
          )}
        </div>
      </div>
      <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap mt-3">
        <div className="d-flex flex-wrap align-items-center small gap-2">
          <span>
            <span className={pins.you} /> You
          </span>
          <span>
            <span className={pins.idle} /> Hangout
          </span>
          <span>
            <span className={pins.ongoing} /> Ongoing
          </span>
        </div>
        <button
          type="button"
          aria-label="Open full map"
          onClick={open}
          className={dark ? "btn btn-light btn-sm" : "btn btn-dark btn-sm"}
        >
          Open map
        </button>
      </div>
      <p className="text-body-secondary small mt-2 mb-0">
        Preview only. Open the map to explore live pins.
      </p>
    </section>
  );
}
