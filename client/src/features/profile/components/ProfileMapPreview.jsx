import { useEffect, useState, useRef } from "react";
import mapboxgl from "mapbox-gl";
import { useDarkMode } from "../../../shared/ui/theme";

const token = import.meta.env.VITE_MAPBOX_TOKEN;
const center = [120.9842, 14.5995];

export default function ProfileMapPreview({ pins, view, onOpen }) {
  const dark = useDarkMode();
  const styleUrl = dark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/light-v11";
  const style = useRef(styleUrl);
  const instance = useRef(null);
  const container = useRef(null);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    if (!token) return;
    let map;
    const ready = () => setStatus("ready");
    const failed = () => {
      if (!map?.isStyleLoaded()) setStatus("error");
    };
    const frame = requestAnimationFrame(() => {
      try {
        mapboxgl.accessToken = token;
        map = new mapboxgl.Map({
          container: container.current,
          center,
          zoom: 1.6,
          interactive: false,
          attributionControl: true,
          trackResize: false,
          style: style.current,
        });
        instance.current = map;
        map.on("style.load", ready);
        map.on("error", failed);
      } catch {
        setStatus("error");
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      if (!map) return;
      map.off("style.load", ready);
      map.off("error", failed);
      instance.current = null;
      map.remove();
    };
  }, []);
  useEffect(() => {
    if (style.current === styleUrl) return;
    style.current = styleUrl;
    instance.current?.setStyle(styleUrl);
  }, [styleUrl]);
  useEffect(() => {
    const map = instance.current;
    if (!map || status !== "ready") return;
    const bounds = new mapboxgl.LngLatBounds();
    const markers = pins.map((pin) => {
      bounds.extend(pin.point);
      const element = document.createElement("div");
      element.className = [
        "p-1 border rounded-circle shadow-sm",
        view === "created" ? "bg-dark border-light" : "bg-light border-dark",
        pin.isClosed ? "opacity-50" : pin.isLive ? "border-3" : "border-2",
      ].join(" ");
      return new mapboxgl.Marker({ element, anchor: "center" }).setLngLat(pin.point).addTo(map);
    });
    const observer = new ResizeObserver(() => {
      map.resize();
      if (pins.length) map.fitBounds(bounds, { padding: 42, maxZoom: 12, duration: 0 });
      else map.jumpTo({ center, zoom: 1.6 });
    });
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      markers.forEach((m) => m.remove());
    };
  }, [pins, view, status]);
  return (
    <>
      <div className="ratio ratio-16x9 bg-body-tertiary rounded-3 overflow-hidden">
        <div
          onClick={(e) => {
            if (!e.target.closest("a,button,summary")) onOpen();
          }}
        >
          <div className="position-absolute top-0 start-0 w-100 h-100" ref={container} />
          {(!token || status !== "ready") && (
            <div
              role={!token || status === "error" ? "alert" : "status"}
              className="position-absolute top-50 start-50 translate-middle bg-body rounded p-2 text-center text-break"
            >
              {!token ? (
                <>
                  Missing Mapbox token. Set <code>VITE_MAPBOX_TOKEN</code>.
                </>
              ) : status === "error" ? (
                "Map preview unavailable."
              ) : (
                "Loading map..."
              )}
            </div>
          )}
        </div>
      </div>
      <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary mt-2" onClick={onOpen}>
        Open full map view
      </button>
    </>
  );
}
