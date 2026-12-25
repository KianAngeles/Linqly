import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import mapboxgl from "mapbox-gl";
import dayjs from "dayjs";
import { hangoutsApi } from "../api/hangouts.api";
import { friendsApi } from "../../../api/friends.api";
import { useAuth } from "../../../store/AuthContext";
import { socket } from "../../../shared/realtime/socket.js";
import { API_BASE } from "../../../shared/api/http.js";
import { createLocationMarker, createPin } from "../components/mapMarkers";
import { useDarkMode } from "../../../shared/ui/theme";
import showIcon from "../../../assets/icons/map-icons/show.png";
import hiddenIcon from "../../../assets/icons/map-icons/hidden.png";
import HangoutConfirmation from "../components/HangoutConfirmation";
import NotificationAvatar from "../../notifications/components/NotificationAvatar";
import MapActions from "../components/MapActions";
import HangoutsLoadingEmpty from "../components/HangoutsLoadingEmpty";
import HangoutDetailCard from "../components/HangoutDetailCard";
import HangoutModal from "../components/HangoutModal";
import HangoutSheet from "../components/HangoutSheet";
import MapCanvas from "../components/MapCanvas";
import HangoutsPanel from "../components/HangoutsPanel";
import ControlsPanel from "../components/ControlsPanel";
import MapOverlayDrawer from "../components/MapOverlayDrawer";

const FALLBACK_CENTER = { lng: 120.9842, lat: 14.5995 };
const DEFAULT_RADIUS_METERS = 8000;
const MAP_STATE_KEY = "linqly.hangouts.mapState";
const HANGOUT_PIN_OFFSET = [0, -5];
const MAP_STYLE_LIGHT = "mapbox://styles/mapbox/streets-v12";
const MAP_STYLE_DARK = "mapbox://styles/mapbox/dark-v11";
const MAP_DESKTOP_BREAKPOINT = 1200;
const MAP_MOBILE_BREAKPOINT = 768;
const CLOSED_HANGOUT_STATUSES = new Set([
  "closed",
  "ended",
  "completed",
  "cancelled",
  "canceled",
  "done",
  "inactive",
]);

function formatDateTime(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString();
}

function formatDistance(meters) {
  if (typeof meters !== "number") return "";
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${meters} m`;
}

function isHangoutClosed(hangout) {
  if (!hangout || typeof hangout !== "object") return true;
  const status = String(hangout.status || "").toLowerCase().trim();
  if (CLOSED_HANGOUT_STATUSES.has(status)) return true;
  const endsAtMs = hangout?.endsAt ? new Date(hangout.endsAt).getTime() : NaN;
  if (Number.isFinite(endsAtMs) && endsAtMs < new Date().getTime()) return true;
  return false;
}

function resolveAvatar(avatarUrl) {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith("http://") || avatarUrl.startsWith("https://")) {
    return avatarUrl;
  }
  return `${API_BASE}${avatarUrl}`;
}

function sortSearchResults(features = []) {
  return [...features].sort((a, b) => {
    const aPoi = a.place_type?.includes("poi") ? 1 : 0;
    const bPoi = b.place_type?.includes("poi") ? 1 : 0;
    return bPoi - aPoi;
  });
}

function HangoutList({ items, emptyCopy, isLoading, selectedId, onSelect, getDistance }) {
  if (isLoading || !items.length) {
    return (
      <div role="status" className="text-body-secondary small px-3 pb-3">
        {isLoading ? "Loading hangouts..." : emptyCopy}
      </div>
    );
  }

  return (
    <div className="list-group list-group-flush rounded-bottom-3">
      {items.map((h) => {
        const active = selectedId === h._id;
        return (
          <button
            key={h._id}
            type="button"
            className={`list-group-item list-group-item-action d-flex gap-2 text-start py-3 ${active ? "bg-body-secondary border-start border-4 border-dark-subtle" : ""}`}
            aria-current={active ? "true" : undefined}
            onClick={() => onSelect(h)}
          >
            <NotificationAvatar
              src={resolveAvatar(h.creator?.avatarUrl)}
              name={h.creator?.username || h.title || "H"}
            />
            <span className="d-flex flex-column small text-body-secondary text-break">
              <span className="fw-semibold text-body">{h.title || "Untitled"}</span>
              <span>{h.creator?.username || "Unknown"}</span>
              <span className="mt-1">{h.timeLabel || formatDateTime(h.startsAt)}</span>
              <span>{getDistance(h)} · {h.attendeeCount || h.attendees?.length || 0} attending</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function HangoutsMap() {
  const nav = useNavigate();
  const { user, accessToken } = useAuth();
  const mapRef = useRef(null);
  const currentMapStyleRef = useRef("");
  const detailRef = useRef(null);
  const mapContainerRef = useRef(null);

  const [center, setCenter] = useState(FALLBACK_CENTER);
  const [mapReady, setMapReady] = useState(false);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [radiusMeters, setRadiusMeters] = useState(DEFAULT_RADIUS_METERS);
  const [zoom, setZoom] = useState(12);
  const [feed, setFeed] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const isJoined =
    selected?.attendees?.some((a) => String(a.id) === String(user?.id)) || false;
  const [isLoading, setIsLoading] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [draftPin, setDraftPin] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [shareEnabled, setShareEnabled] = useState(false);
  const [shareError, setShareError] = useState("");
  const [shareAllEnabled, setShareAllEnabled] = useState(false);
  const [shareAllError, setShareAllError] = useState("");
  const [shareAllLoading, setShareAllLoading] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareAllNote, setShareAllNote] = useState("");
  const [friendLocations, setFriendLocations] = useState({});
  const [driveDistanceKm, setDriveDistanceKm] = useState(null);
  const [driveDistanceLoading, setDriveDistanceLoading] = useState(false);
  const [driveDistanceError, setDriveDistanceError] = useState("");
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [route, setRoute] = useState(null);
  const routeVisible = !!route && route.id === selected?._id;
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [showWithinList, setShowWithinList] = useState(true);
  const [showJoinedList, setShowJoinedList] = useState(true);
  const [showMyHangouts, setShowMyHangouts] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [shareNoteError, setShareNoteError] = useState("");
  const [joinActionError, setJoinActionError] = useState("");
  const [attendeeStatusUpdatingId, setAttendeeStatusUpdatingId] = useState("");
  const [attendeeStatusError, setAttendeeStatusError] = useState("");
  const [joinRequestActionKey, setJoinRequestActionKey] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchCountry, setSearchCountry] = useState("ph");
  const searchRef = useRef(null);
  const [locating, setLocating] = useState(true);
  const [locationEnabled, setLocationEnabled] = useState(null);
  const [formState, setFormState] = useState(() => ({
    title: "",
    description: "",
    startsAt: null,
    durationMinutes: 120,
    visibility: "friends",
    maxAttendees: "",
    anyoneCanJoin: true,
    createGroupChat: true,
  }));
  const [searchParams] = useSearchParams();
  const hangoutIdParam = searchParams.get("hangoutId");
  const hangoutClosedParam = searchParams.get("hangoutClosed");
  const hangoutTitleParam = searchParams.get("hangoutTitle");
  const handledHangoutIdRef = useRef(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [removeAttendeeTarget, setRemoveAttendeeTarget] = useState(null);
  const [showHangoutClosedModal, setShowHangoutClosedModal] = useState(false);
  const joinedHangoutRoomRef = useRef(null);
  const dark = useDarkMode();
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === "undefined" ? MAP_DESKTOP_BREAKPOINT : window.innerWidth
  );
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);

  const mapboxToken = useMemo(() => import.meta.env.VITE_MAPBOX_TOKEN || "", []);
  const mapStyleUrl = dark ? MAP_STYLE_DARK : MAP_STYLE_LIGHT;
  const isDesktopLayout = viewportWidth >= MAP_DESKTOP_BREAKPOINT;
  const isMobileLayout = viewportWidth < MAP_MOBILE_BREAKPOINT;
  const isTabletLayout = !isDesktopLayout && !isMobileLayout;
  useEffect(() => {
    const lang = navigator.language || "";
    const region = lang.split("-")[1];
    if (region) {
      setSearchCountry(region.toLowerCase());
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (isDesktopLayout) {
      setLeftDrawerOpen(false);
      setRightDrawerOpen(false);
      setMobileControlsOpen(false);
      return;
    }
    if (isTabletLayout) {
      setMobileControlsOpen(false);
      return;
    }
    setLeftDrawerOpen(false);
    setRightDrawerOpen(false);
  }, [isDesktopLayout, isTabletLayout]);

  useEffect(() => {
    if (hangoutClosedParam === "1") {
      setShowHangoutClosedModal(true);
    }
  }, [hangoutClosedParam]);

  useEffect(() => {
    if (!mapboxToken || !userLocation) return;
    const params = new URLSearchParams({
      access_token: mapboxToken,
      types: "country",
      limit: "1",
    });
    const url =
      "https://api.mapbox.com/geocoding/v5/mapbox.places/" +
      `${userLocation.lng},${userLocation.lat}.json?${params.toString()}`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        const code = data?.features?.[0]?.properties?.short_code;
        if (code) {
          setSearchCountry(code.toLowerCase());
        }
      })
      .catch(() => {});
  }, [mapboxToken, userLocation]);

  useEffect(() => {
    if (!mapboxToken) return;
    mapboxgl.accessToken = mapboxToken;
  }, [mapboxToken]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(MAP_STATE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved?.center?.lng && saved?.center?.lat) {
        setCenter({ lng: saved.center.lng, lat: saved.center.lat });
      }
      if (typeof saved?.zoom === "number") setZoom(saved.zoom);
      if (typeof saved?.radiusMeters === "number") setRadiusMeters(saved.radiusMeters);
      if (saved?.mapReady) setMapReady(true);
    } catch {
      // ignore
    }
  }, []);

  function buildRadiusCircle({ lng, lat }, radius) {
    const points = 64;
    const coords = [];
    const earthRadius = 6371000;
    const d = radius / earthRadius;
    const lat1 = (lat * Math.PI) / 180;
    const lng1 = (lng * Math.PI) / 180;

    for (let i = 0; i <= points; i += 1) {
      const bearing = (i / points) * Math.PI * 2;
      const lat2 = Math.asin(
        Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing)
      );
      const lng2 =
        lng1 +
        Math.atan2(
          Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
          Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
        );
      coords.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
    }

    return {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [coords],
      },
      properties: {},
    };
  }

  // Read the latest view for initial creation. Subsequent changes update this map in place.
  const initialView = useEffectEvent(() => ({ center, zoom, mapStyleUrl }));
  const radiusData = useEffectEvent(() => buildRadiusCircle(center, radiusMeters));

  useEffect(() => {
    if (!mapReady) return;
    if (locationEnabled !== true) return;
    if (mapRef.current || !mapContainerRef.current) return;
    if (!mapboxToken) return;

    const view = initialView();
    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: view.mapStyleUrl,
      center: [view.center.lng, view.center.lat],
      zoom: view.zoom,
    });
    currentMapStyleRef.current = view.mapStyleUrl;
    // Mapbox projects DOM markers beyond the visible edges during pan and zoom.
    map.getCanvasContainer().classList.add("position-relative", "h-100", "overflow-hidden");

    map.on("style.load", () => {
      if (!map.getSource("hangout-radius")) {
        map.addSource("hangout-radius", {
          type: "geojson",
          data: radiusData(),
        });
        map.addLayer({
          id: "hangout-radius-fill",
          type: "fill",
          source: "hangout-radius",
          paint: {
            "fill-color": "#6b7280",
            "fill-opacity": 0.18,
          },
        });
        map.addLayer({
          id: "hangout-radius-outline",
          type: "line",
          source: "hangout-radius",
          paint: {
            "line-color": "#111827",
            "line-width": 2,
            "line-opacity": 0.5,
          },
        });
      }
      if (!map.getSource("hangout-route")) {
        map.addSource("hangout-route", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addLayer({
          id: "hangout-route-line",
          type: "line",
          source: "hangout-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: {
            "line-color": "#0d6efd",
            "line-width": 4,
            "line-opacity": 0.7,
          },
        });
      }
      setMapLoaded(true);
    });
    map.on("click", (e) => {
      if (e.originalEvent?.target !== map.getCanvas()) return;
      setDraftPin({ lng: e.lngLat.lng, lat: e.lngLat.lat });
      setShowCreate(true);
    });
    // No auto-refresh on pan/zoom to avoid extra feed refreshes.

    mapRef.current = map;
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(map.getContainer());
    return () => {
      observer.disconnect();
      setMapLoaded(false);
      mapRef.current = null;
      map.remove();
    };
  }, [mapboxToken, mapReady, locationEnabled]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (currentMapStyleRef.current === mapStyleUrl) return;
    setMapLoaded(false);
    currentMapStyleRef.current = mapStyleUrl;
    // A diff-only switch can skip style.load and strand the route and marker effects.
    map.setStyle(mapStyleUrl, { diff: false });
  }, [mapStyleUrl]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setCenter([center.lng, center.lat]);
  }, [center.lat, center.lng]);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setZoom(zoom);
  }, [zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoaded) return;
    const controls = new mapboxgl.NavigationControl();
    map.addControl(controls, isDesktopLayout ? "bottom-left" : "top-right");
    return () => {
      if (mapRef.current === map) map.removeControl(controls);
    };
  }, [mapLoaded, isDesktopLayout]);

  const requestLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocating(false);
      setLocationEnabled(false);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        setCenter(next);
        setUserLocation(next);
        setLocating(false);
        setLocationEnabled(true);
      },
      () => {
        setLocating(false);
        setLocationEnabled(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    requestLocation();
  }, [requestLocation]);

  useEffect(() => {
    if (!navigator.permissions?.query) return undefined;
    let active = true;
    let permission;
    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (!active) return;
        permission = status;
        status.onchange = () => {
          if (status.state === "granted") {
            requestLocation();
          }
        };
      })
      .catch(() => {});
    return () => {
      active = false;
      if (permission) permission.onchange = null;
    };
  }, [requestLocation]);

  const loadDetails = useCallback(async (hangoutId) => {
    if (!accessToken || !hangoutId) return;
    setIsDetailLoading(true);
    try {
      const data = await hangoutsApi.get(accessToken, hangoutId);
      const hangout = data?.hangout || null;
      if (isHangoutClosed(hangout)) {
        setSelected(null);
        if (hangoutIdParam && String(hangoutIdParam) === String(hangoutId)) {
          setShowHangoutClosedModal(true);
        }
      } else {
        setSelected(hangout);
      }
    } catch {
      setSelected(null);
      if (hangoutIdParam && String(hangoutIdParam) === String(hangoutId)) {
        setShowHangoutClosedModal(true);
      }
    } finally {
      setIsDetailLoading(false);
    }
  }, [accessToken, hangoutIdParam]);

  const loadFeed = useCallback(async (lng, lat) => {
    if (!accessToken) return;
    setIsLoading(true);
    try {
      const data = await hangoutsApi.feed(accessToken, {
        lng,
        lat,
        radius: radiusMeters,
      });
      setFeed(data.hangouts || []);
    } catch {
      setFeed([]);
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, radiusMeters]);

  useEffect(() => {
    if (!accessToken) return;
    loadFeed(center.lng, center.lat);
  }, [accessToken, center.lat, center.lng, loadFeed]);

  useEffect(() => {
    if (!accessToken) return;
    const onNew = () => {
      loadFeed(center.lng, center.lat);
      if (selectedIdRef.current) {
        loadDetails(selectedIdRef.current);
      }
    };
    socket.on("hangout:new", onNew);
    socket.on("hangout:update", onNew);
    return () => {
      socket.off("hangout:new", onNew);
      socket.off("hangout:update", onNew);
    };
  }, [accessToken, center.lat, center.lng, loadFeed, loadDetails]);

  useEffect(() => {
    if (!accessToken) {
      setFriendLocations({});
      return;
    }
    let active = true;
    friendsApi
      .locations(accessToken)
      .then((data) => {
        if (!active) return;
        const next = {};
        for (const entry of data.locations || []) {
          if (entry?.user?.id) next[entry.user.id] = entry;
        }
        setFriendLocations(next);
      })
      .catch(() => {
        if (active) setFriendLocations({});
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  useEffect(() => {
    function handleFriendLocation(payload) {
      if (!payload?.user?.id) return;
      setFriendLocations((prev) => ({
        ...prev,
        [payload.user.id]: payload,
      }));
    }

    function handleFriendLocationStop(payload) {
      const userId = payload?.userId;
      if (!userId) return;
      setFriendLocations((prev) => {
        if (!prev[userId]) return prev;
        const next = { ...prev };
        delete next[userId];
        return next;
      });
    }

    socket.on("friends:location", handleFriendLocation);
    socket.on("friends:location:stop", handleFriendLocationStop);
    return () => {
      socket.off("friends:location", handleFriendLocation);
      socket.off("friends:location:stop", handleFriendLocationStop);
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    if (showCreate && draftPin) return;
    const markers = [];
    const visibility = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.inert = !entry.isIntersecting;
    }, { root: mapRef.current.getContainer() });

    for (const h of feed) {
      const coords = h.location?.coordinates;
      if (!coords || coords.length < 2) continue;
      const isActive = selectedId === h._id;
      const markerEl = createPin({ title: h.title, active: isActive });
      const marker = new mapboxgl.Marker({
        element: markerEl,
        anchor: "bottom",
        offset: HANGOUT_PIN_OFFSET,
      })
        .setLngLat(coords)
        .addTo(mapRef.current);
      marker.getElement().addEventListener("click", (e) => {
        e.stopPropagation();
        if (selectedId === h._id && isDetailOpen) {
          closeHangoutDetails();
          return;
        }
        openHangoutDetails(h);
      });
      visibility.observe(markerEl);
      markers.push(marker);
    }
    return () => {
      visibility.disconnect();
      markers.forEach((marker) => marker.remove());
    };
  }, [
    feed,
    mapLoaded,
    selectedId,
    isDetailOpen,
    showCreate,
    draftPin,
  ]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    if (!draftPin) return;
    const marker = new mapboxgl.Marker({
      element: createPin({ draft: true }),
      anchor: "bottom",
      offset: HANGOUT_PIN_OFFSET,
    })
      .setLngLat([draftPin.lng, draftPin.lat])
      .addTo(mapRef.current);
    return () => marker.remove();
  }, [draftPin, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    if (!isJoined || !isDetailOpen) return;
    const markers = [];

    const shared = selected?.sharedLocations || [];
    for (const entry of shared) {
      const coords = entry.location?.coordinates;
      if (!coords || coords.length < 2) continue;
      const el = createLocationMarker(
        entry.user, resolveAvatar(entry.user?.avatarUrl), entry.note?.slice(0, 20)
      );
      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat(coords)
        .addTo(mapRef.current);
      markers.push(marker);
    }
    return () => markers.forEach((marker) => marker.remove());
  }, [selected?.sharedLocations, mapLoaded, isJoined, isDetailOpen]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const markers = [];

    for (const entry of Object.values(friendLocations)) {
      if (entry?.user?.id && user?.id && String(entry.user.id) === String(user.id)) {
        continue;
      }
      const coords = entry?.location;
      if (!coords || typeof coords.lng !== "number" || typeof coords.lat !== "number")
        continue;
      const el = createLocationMarker(
        entry.user, resolveAvatar(entry.user?.avatarUrl), entry.note?.trim().slice(0, 16)
      );
      const marker = new mapboxgl.Marker({
        element: el,
        anchor: "bottom",
      })
        .setLngLat([coords.lng, coords.lat])
        .addTo(mapRef.current);
      markers.push(marker);
    }
    return () => markers.forEach((marker) => marker.remove());
  }, [friendLocations, mapLoaded, user?.id]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded || !userLocation) return;

    const el = shareAllEnabled
      ? createLocationMarker(user, resolveAvatar(user?.avatarUrl), shareAllNote.trim().slice(0, 16))
      : document.createElement("div");
    if (!shareAllEnabled) {
      el.className = "rounded-circle bg-dark border border-white border-2 p-2 shadow";
      el.title = "Your location";
    }
    const marker = new mapboxgl.Marker({ element: el, anchor: shareAllEnabled ? "bottom" : "center" })
      .setLngLat([userLocation.lng, userLocation.lat])
      .addTo(mapRef.current);
    return () => marker.remove();
  }, [userLocation, mapLoaded, shareAllEnabled, user, shareAllNote]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const source = mapRef.current.getSource("hangout-radius");
    if (!source) return;
    source.setData(buildRadiusCircle(center, radiusMeters));
  }, [center, radiusMeters, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const source = mapRef.current.getSource("hangout-route");
    if (!source) return;
    source.setData(routeVisible ? route.data : { type: "FeatureCollection", features: [] });
  }, [mapLoaded, route, routeVisible]);

  useEffect(() => {
    setRoute(null);
  }, [selected?._id]);

  useEffect(() => {
    if (!selectedId || !accessToken) {
      setSelected(null);
      return;
    }
    loadDetails(selectedId);
  }, [selectedId, accessToken, loadDetails]);

  useEffect(() => {
    setJoinActionError("");
    setJoinRequestActionKey("");
    setAttendeeStatusError("");
    setAttendeeStatusUpdatingId("");
  }, [selected?._id]);

  useEffect(() => {
    if (!hangoutIdParam) return;
    if (handledHangoutIdRef.current === hangoutIdParam) return;
    handledHangoutIdRef.current = hangoutIdParam;
    const found = feed.find((h) => h._id === hangoutIdParam);
    if (found) {
      if (isHangoutClosed(found)) {
        closeHangoutDetails();
        setShowHangoutClosedModal(true);
        return;
      }
      openHangoutDetails(found);
      const coords = found.location?.coordinates;
      if (mapRef.current && mapLoaded && coords?.length === 2) {
        mapRef.current.flyTo({
          center: coords,
          zoom: 14,
          essential: true,
        });
      }
      return;
    }
    if (accessToken) {
      openHangoutDetails(hangoutIdParam);
    }
  }, [hangoutIdParam, feed, mapLoaded, accessToken]);

  useEffect(() => {
    if (!hangoutIdParam || !selected || selected._id !== hangoutIdParam) return;
    const coords = selected.location?.coordinates;
    if (!mapRef.current || !mapLoaded || !coords || coords.length < 2) return;
    mapRef.current.flyTo({ center: coords, zoom: 14, essential: true });
  }, [hangoutIdParam, selected, mapLoaded]);

  function distanceKm(a, b) {
    if (!a || !b) return null;
    const toRad = (n) => (n * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  const isCreator = selected && String(selected.creator?.id) === String(user?.id);
  const isFull =
    selected?.maxAttendees &&
    selected.attendeeCount >= selected.maxAttendees &&
    !isJoined;
  const isJoinApprovalRequired = (selected?.joinPolicy || "open") === "approval";
  const isJoinRequestPending = String(selected?.joinRequestStatus || "none") === "pending";
  const joinedHangouts = useMemo(
    () =>
      feed.filter((h) => {
        const isAttendee = (h.attendees || []).some(
          (a) => String(a.id) === String(user?.id)
        );
        const isCreator = String(h.creator?.id || "") === String(user?.id || "");
        return isAttendee && !isCreator;
      }),
    [feed, user?.id]
  );
  const myHangouts = useMemo(
    () => feed.filter((h) => String(h.creator?.id) === String(user?.id)),
    [feed, user?.id]
  );
  const shareTargets = useMemo(() => {
    const ids = new Set();
    if (shareEnabled && selected?._id && isJoined) {
      ids.add(selected._id);
    }
    return Array.from(ids);
  }, [shareEnabled, selected?._id, isJoined]);
  const shareTargetsRef = useRef([]);
  const shareNoteRef = useRef(shareNote);
  const shareAllEnabledRef = useRef(shareAllEnabled);
  const shareAllNoteRef = useRef(shareAllNote);
  const selectedIdRef = useRef(null);
  const shareWatchRef = useRef(null);
  const lastShareSentRef = useRef(0);
  const shareInFlightRef = useRef(false);

  useEffect(() => {
    shareTargetsRef.current = shareTargets;
  }, [shareTargets]);

  useEffect(() => {
    shareAllNoteRef.current = shareAllNote;
  }, [shareAllNote]);

  useEffect(() => {
    if (!shareAllEnabled || !accessToken || !userLocation) return;
    const trimmed = shareAllNote.trim().slice(0, 16);
    const timer = setTimeout(async () => {
      try {
        await friendsApi.updateLocation(accessToken, {
          ...userLocation,
          note: trimmed,
        });
      } catch (err) {
        setShareAllError(err.message || "Failed to update note");
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [shareAllNote, shareAllEnabled, accessToken, userLocation]);

  useEffect(() => {
    shareNoteRef.current = shareNote;
  }, [shareNote]);

  useEffect(() => {
    shareAllEnabledRef.current = shareAllEnabled;
  }, [shareAllEnabled]);

  useEffect(() => {
    selectedIdRef.current = selected?._id || null;
  }, [selected?._id]);

  useEffect(() => {
    const hangoutId = isDetailOpen ? selected?._id : null;
    const prev = joinedHangoutRoomRef.current;
    if (prev && prev !== hangoutId) {
      socket.emit("hangout:leave", { hangoutId: prev });
      joinedHangoutRoomRef.current = null;
    }
    if (hangoutId && prev !== hangoutId) {
      socket.emit("hangout:join", { hangoutId });
      joinedHangoutRoomRef.current = hangoutId;
    }
    if (!hangoutId && prev) {
      socket.emit("hangout:leave", { hangoutId: prev });
      joinedHangoutRoomRef.current = null;
    }
  }, [isDetailOpen, selected?._id]);

  useEffect(() => {
    return () => {
      const prev = joinedHangoutRoomRef.current;
      if (prev) {
        socket.emit("hangout:leave", { hangoutId: prev });
        joinedHangoutRoomRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    function handleStatusUpdate(payload) {
      if (!payload?.hangoutId || !payload?.userId) return;
      if (String(payload.hangoutId) !== String(selectedIdRef.current || "")) return;
      setSelected((prev) => {
        if (!prev) return prev;
        const attendees = (prev.attendees || []).map((a) => {
          if (String(a.id) !== String(payload.userId)) return a;
          return { ...a, status: payload.status, attendanceStatus: payload.status };
        });
        return { ...prev, attendees };
      });
    }
    socket.on("hangout:attendeeStatusUpdated", handleStatusUpdate);
    return () => {
      socket.off("hangout:attendeeStatusUpdated", handleStatusUpdate);
    };
  }, []);

  function updateSelectedAttendeeStatus(userId, status) {
    setSelected((prev) => {
      if (!prev) return prev;
      const attendees = (prev.attendees || []).map((a) => {
        if (String(a.id) !== String(userId)) return a;
        return { ...a, status, attendanceStatus: status };
      });
      return { ...prev, attendees };
    });
  }

  async function handleUpdateAttendeeStatus(userId, nextStatus) {
    if (!selected?._id || !accessToken || !userId) return;
    const current = (selected.attendees || []).find(
      (a) => String(a.id) === String(userId)
    );
    const prevStatus = current?.status || current?.attendanceStatus || "Confirmed";
    updateSelectedAttendeeStatus(userId, nextStatus);
    setAttendeeStatusUpdatingId(String(userId));
    setAttendeeStatusError("");
    try {
      const data = await hangoutsApi.updateAttendeeStatus(
        accessToken,
        selected._id,
        nextStatus
      );
      if (data?.hangout && String(data.hangout._id) === String(selected._id)) {
        setSelected(data.hangout);
      } else if (data?.attendee?.status) {
        updateSelectedAttendeeStatus(userId, data.attendee.status);
      }
    } catch (err) {
      updateSelectedAttendeeStatus(userId, prevStatus);
      setAttendeeStatusError(err.message || "Failed to update status");
    } finally {
      setAttendeeStatusUpdatingId("");
    }
  }

  useEffect(() => {
    if (!mapboxToken || !userLocation || !selected?.location?.coordinates) {
      setDriveDistanceKm(null);
      return;
    }
    const [lng, lat] = selected.location.coordinates;
    if (typeof lng !== "number" || typeof lat !== "number") return;

    let cancelled = false;
    setDriveDistanceLoading(true);
    setDriveDistanceError("");

    const url =
      "https://api.mapbox.com/directions/v5/mapbox/driving/" +
      `${userLocation.lng},${userLocation.lat};${lng},${lat}` +
      `?access_token=${mapboxToken}&overview=false&geometries=geojson`;

    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const meters = data?.routes?.[0]?.distance;
        if (typeof meters === "number") {
          setDriveDistanceKm(meters / 1000);
        } else {
          setDriveDistanceKm(null);
        }
      })
      .catch(() => {
        if (!cancelled) setDriveDistanceError("Failed to load driving distance");
      })
      .finally(() => {
        if (!cancelled) setDriveDistanceLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mapboxToken, userLocation, selected?.location?.coordinates]);

  async function handleToggleRoute() {
    if (!mapRef.current || !mapLoaded) return;
    const source = mapRef.current.getSource("hangout-route");
    if (!source) return;

    if (routeVisible) {
      setRoute(null);
      return;
    }

    if (!mapboxToken || !userLocation || !selected?.location?.coordinates) return;
    const [lng, lat] = selected.location.coordinates;
    if (typeof lng !== "number" || typeof lat !== "number") return;

    setRouteLoading(true);
    setRouteError("");
    try {
      const url =
        "https://api.mapbox.com/directions/v5/mapbox/driving/" +
        `${userLocation.lng},${userLocation.lat};${lng},${lat}` +
        `?access_token=${mapboxToken}&overview=full&geometries=geojson`;
      const r = await fetch(url);
      const data = await r.json();
      if (!r.ok) throw new Error(data?.message || "Route failed");
      const coords = data?.routes?.[0]?.geometry?.coordinates || [];
      const routeData = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "LineString", coordinates: coords },
            properties: {},
          },
        ],
      };
      setRoute({ id: selected._id, data: routeData });
    } catch (err) {
      setRouteError(err.message || "Route failed");
    } finally {
      setRouteLoading(false);
    }
  }

  useEffect(() => {
    if (!shareEnabled || !selected?._id || !accessToken) return;
    if (shareNote.length > 20) return;
    setShareNoteError("");

    const timer = setTimeout(async () => {
      try {
        const data = await hangoutsApi.updateShareNote(accessToken, selected._id, shareNote);
        if (data?.hangout) setSelected(data.hangout);
      } catch (err) {
        setShareNoteError(err.message || "Failed to update note");
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [shareNote, shareEnabled, selected?._id, accessToken]);

  useEffect(() => {
    const isSharing =
      selected?.sharedLocations?.some((x) => String(x.user?.id) === String(user?.id)) ||
      false;
    setShareEnabled(isSharing);
  }, [selected?._id, selected?.sharedLocations, user?.id]);

  useEffect(() => {
    if (!selected?.sharedLocations || !user?.id) return;
    const entry = selected.sharedLocations.find(
      (x) => String(x.user?.id) === String(user.id)
    );
    setShareNote(entry?.note || "");
  }, [selected?.sharedLocations, user?.id]);

  useEffect(() => {
    const shouldShare = shareAllEnabled || shareTargets.length > 0;
    if (!accessToken || !shouldShare) {
      if (shareWatchRef.current !== null) {
        navigator.geolocation.clearWatch(shareWatchRef.current);
        shareWatchRef.current = null;
      }
      return;
    }
    if (!navigator.geolocation || shareWatchRef.current !== null) return;

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        if (shareInFlightRef.current) return;
        const next = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        setUserLocation(next);
        const now = Date.now();
        if (now - lastShareSentRef.current < 30000) return;
        lastShareSentRef.current = now;
        shareInFlightRef.current = true;

        const ids = shareTargetsRef.current;
        for (const id of ids) {
          try {
            const data = await hangoutsApi.shareLocation(accessToken, id, {
              ...next,
              note: id === selectedIdRef.current ? shareNoteRef.current : "",
            });
            if (data?.hangout && id === selectedIdRef.current) {
              setSelected(data.hangout);
            }
          } catch (err) {
            const message = err.message || "Failed to share location";
            if (shareAllEnabledRef.current) {
              setShareAllError((prev) => (prev === message ? prev : message));
            } else {
              setShareError((prev) => (prev === message ? prev : message));
            }
          }
        }
        if (shareAllEnabledRef.current) {
          try {
            await friendsApi.updateLocation(accessToken, {
              ...next,
              note: shareAllNoteRef.current,
            });
          } catch (err) {
            const message = err.message || "Failed to share location";
            setShareAllError((prev) => (prev === message ? prev : message));
          }
        }
        shareInFlightRef.current = false;
      },
      () => {
        const message = "Location permission is required to share.";
        if (shareAllEnabledRef.current) {
          setShareAllError((prev) => (prev === message ? prev : message));
        } else {
          setShareError((prev) => (prev === message ? prev : message));
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000 }
    );

    shareWatchRef.current = watchId;
    return () => {
      if (shareWatchRef.current === watchId) {
        navigator.geolocation.clearWatch(watchId);
        shareWatchRef.current = null;
      }
    };
  }, [accessToken, shareTargets.length, shareAllEnabled]);

  async function handleJoinLeave() {
    if (!selected || !accessToken) return;
    setJoinActionError("");
    try {
      if (isJoined) {
        await hangoutsApi.leave(accessToken, selected._id);
        setShareEnabled(false);
      } else {
        await hangoutsApi.join(accessToken, selected._id);
      }
      await loadFeed(center.lng, center.lat);
      await loadDetails(selected._id);
    } catch (err) {
      setJoinActionError(err.message || "Unable to update join state");
    }
  }

  async function handleApproveJoinRequest(requestUserId) {
    if (!selected?._id || !requestUserId || !accessToken) return;
    const key = `accept:${requestUserId}`;
    setJoinRequestActionKey(key);
    setJoinActionError("");
    try {
      await hangoutsApi.acceptJoinRequest(accessToken, selected._id, requestUserId);
      await loadFeed(center.lng, center.lat);
      await loadDetails(selected._id);
    } catch (err) {
      setJoinActionError(err.message || "Unable to accept join request");
    } finally {
      setJoinRequestActionKey("");
    }
  }

  async function handleDeclineJoinRequest(requestUserId) {
    if (!selected?._id || !requestUserId || !accessToken) return;
    const key = `decline:${requestUserId}`;
    setJoinRequestActionKey(key);
    setJoinActionError("");
    try {
      await hangoutsApi.declineJoinRequest(accessToken, selected._id, requestUserId);
      await loadFeed(center.lng, center.lat);
      await loadDetails(selected._id);
    } catch (err) {
      setJoinActionError(err.message || "Unable to decline join request");
    } finally {
      setJoinRequestActionKey("");
    }
  }

  function openRemoveAttendeeConfirm(attendee) {
    if (!attendee?.id || !selected?._id) return;
    setRemoveAttendeeTarget({
      id: String(attendee.id),
      username: attendee.username || "user",
      displayName: attendee.displayName || attendee.username || "user",
    });
  }

  function closeRemoveAttendeeConfirm() {
    setRemoveAttendeeTarget(null);
  }

  async function confirmRemoveAttendee() {
    if (!isCreator || !selected?._id || !removeAttendeeTarget?.id || !accessToken) return;
    await hangoutsApi.removeAttendee(accessToken, selected._id, removeAttendeeTarget.id);
    setRemoveAttendeeTarget(null);
    await loadFeed(center.lng, center.lat);
    await loadDetails(selected._id);
  }

  function openDeleteConfirm() {
    if (!selected) return;
    setShowDeleteConfirm(true);
  }

  function closeDeleteConfirm() {
    setShowDeleteConfirm(false);
  }

  async function confirmDelete() {
    if (!isCreator || !selected?._id || !accessToken) return;
    await hangoutsApi.remove(accessToken, selected._id);
    setShowDeleteConfirm(false);
    closeHangoutDetails();
    await loadFeed(center.lng, center.lat);
  }

  async function handleSubmit(start) {
    if (!accessToken || !draftPin) throw new Error("Failed to create hangout.");
    const startsAt = start.toISOString();
    const payload = {
      title: formState.title.trim(),
      description: formState.description.trim(),
      startsAt,
      durationMinutes: Number(formState.durationMinutes || 120),
      location: { lng: draftPin.lng, lat: draftPin.lat },
      visibility: formState.visibility,
      anyoneCanJoin: formState.anyoneCanJoin !== false,
      maxAttendees:
        formState.maxAttendees === "" ? null : Number(formState.maxAttendees),
    };
    if (!isEditing) {
      payload.createGroupChat = formState.createGroupChat !== false;
    }

    if (isEditing && editingId) {
      await hangoutsApi.update(accessToken, editingId, payload);
    } else {
      await hangoutsApi.create(accessToken, payload);
    }
    closeModal();
    await loadFeed(center.lng, center.lat);
    if (selectedId) await loadDetails(selectedId);
  }

  function handleShowMap() {
    setMapReady(true);
  }

  async function handleToggleShareLocation() {
    if (!selected || !accessToken) return;
    if (shareLoading) return;
    setShareError("");
    setShareLoading(true);
    if (!shareEnabled) {
      if (!navigator.geolocation) {
        setShareError("Location is not supported on this device.");
        setShareLoading(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const next = { lng: pos.coords.longitude, lat: pos.coords.latitude };
          setUserLocation(next);
          try {
            const data = await hangoutsApi.shareLocation(accessToken, selected._id, {
              ...next,
              note: shareNote,
            });
            if (data?.hangout) setSelected(data.hangout);
            setShareEnabled(true);
          } catch (err) {
            setShareError(err.message || "Failed to share location");
          } finally {
            setShareLoading(false);
          }
        },
        () => {
          setShareError("Location permission is required to share.");
          setShareLoading(false);
        }
      );
    } else {
      try {
        const data = await hangoutsApi.stopSharing(accessToken, selected._id);
        if (data?.hangout) setSelected(data.hangout);
        setShareEnabled(false);
      } catch (err) {
        setShareError(err.message || "Failed to stop sharing");
      } finally {
        setShareLoading(false);
      }
    }
  }

  async function handleToggleShareAll() {
    if (!accessToken) return;
    if (shareAllLoading) return;
    setShareAllError("");
    setShareAllLoading(true);

    if (!shareAllEnabled) {
      if (!navigator.geolocation) {
        setShareAllError("Location is not supported on this device.");
        setShareAllLoading(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const next = { lng: pos.coords.longitude, lat: pos.coords.latitude };
          setUserLocation(next);
          setShareAllEnabled(true);
          try {
            await friendsApi.updateLocation(accessToken, { ...next, note: shareAllNote });
          } catch (err) {
            setShareAllError(err.message || "Failed to share location");
          } finally {
            setShareAllLoading(false);
          }
        },
        () => {
          setShareAllError("Location permission is required to share.");
          setShareAllLoading(false);
        }
      );
      return;
    }

    setShareAllEnabled(false);
    try {
      await friendsApi.stopLocation(accessToken);
    } catch (err) {
      setShareAllError(err.message || "Failed to stop sharing");
    } finally {
      setShareAllLoading(false);
    }
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (!mapboxToken) return;
    const q = searchQuery.trim();
    if (!q) return;

    setSearchLoading(true);
    setSearchError("");
    try {
      const params = new URLSearchParams({
        access_token: mapboxToken,
        limit: "10",
        proximity: `${center.lng},${center.lat}`,
        types: "poi,place,address",
        autocomplete: "true",
        fuzzyMatch: "true",
      });
      if (searchCountry) params.set("country", searchCountry);
      const url =
        "https://api.mapbox.com/geocoding/v5/mapbox.places/" +
        encodeURIComponent(q) +
        `.json?${params.toString()}`;
      const r = await fetch(url);
      const data = await r.json();
      if (!r.ok) throw new Error(data?.message || "Search failed");
      setSearchResults(sortSearchResults(data.features || []));
    } catch (err) {
      setSearchResults([]);
      setSearchError(err.message || "Search failed");
    } finally {
      setSearchLoading(false);
    }
  }

  useEffect(() => {
    if (!mapReady || !mapboxToken) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchError("");
      return;
    }

    const timer = setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");
      try {
        const params = new URLSearchParams({
          access_token: mapboxToken,
          limit: "10",
          proximity: `${center.lng},${center.lat}`,
          types: "poi,place,address",
          autocomplete: "true",
          fuzzyMatch: "true",
        });
        if (searchCountry) params.set("country", searchCountry);
        const url =
          "https://api.mapbox.com/geocoding/v5/mapbox.places/" +
          encodeURIComponent(q) +
          `.json?${params.toString()}`;
        const r = await fetch(url);
        const data = await r.json();
        if (!r.ok) throw new Error(data?.message || "Search failed");
        setSearchResults(sortSearchResults(data.features || []));
      } catch (err) {
        setSearchResults([]);
        setSearchError(err.message || "Search failed");
      } finally {
        setSearchLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [searchQuery, mapReady, mapboxToken, center.lat, center.lng, searchCountry]);

  function handleSelectResult(feature) {
    if (!feature?.center || feature.center.length < 2) return;
    const [lng, lat] = feature.center;
    setCenter({ lng, lat });
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [lng, lat], zoom: 14, essential: true });
    }
    setSearchResults([]);
  }

  useEffect(() => {
    if (searchResults.length === 0) return;
    function handleClickOutside(e) {
      if (!searchRef.current) return;
      if (!searchRef.current.contains(e.target)) {
        setSearchResults([]);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [searchResults.length]);

  function closeModal() {
    setShowCreate(false);
    setIsEditing(false);
    setEditingId(null);
    setDraftPin(null);
    setFormState({
      title: "",
      description: "",
      startsAt: null,
      durationMinutes: 120,
      visibility: "friends",
      maxAttendees: "",
      anyoneCanJoin: true,
      createGroupChat: true,
    });
  }

  function openEdit() {
    if (!selected) return;
    const coords = selected.location?.coordinates;
    if (coords?.length === 2) {
      setDraftPin({ lng: coords[0], lat: coords[1] });
    }
    setIsEditing(true);
    setEditingId(selected._id);
    const start = selected.startsAt ? dayjs(selected.startsAt) : null;
    const end = selected.endsAt ? dayjs(selected.endsAt) : null;
    setFormState({
      title: selected.title || "",
      description: selected.description || "",
      startsAt: start?.isValid() ? start : null,
      durationMinutes: start?.isValid() && end?.isValid()
        ? Math.max(15, Math.round((end.valueOf() - start.valueOf()) / 60000))
        : 120,
      visibility: selected.visibility || "friends",
      maxAttendees: selected.maxAttendees ?? "",
      anyoneCanJoin: (selected.joinPolicy || "open") !== "approval",
      createGroupChat: true,
    });
    setShowCreate(true);
  }

  useEffect(() => {
    try {
      localStorage.setItem(
        MAP_STATE_KEY,
        JSON.stringify({
          center,
          zoom,
          radiusMeters,
          mapReady,
        })
      );
    } catch {
      // ignore
    }
  }, [center, zoom, radiusMeters, mapReady]);

  const openListDrawer = useCallback(() => {
    setLeftDrawerOpen(true);
    setRightDrawerOpen(false);
  }, []);

  const openControlsDrawer = useCallback(() => {
    setRightDrawerOpen(true);
    setLeftDrawerOpen(false);
  }, []);

  const closeTabletDrawers = useCallback(() => {
    setLeftDrawerOpen(false);
    setRightDrawerOpen(false);
  }, []);

  function handleRecenter() {
    if (!userLocation) return;
    setCenter(userLocation);
    setZoom(14);
    if (mapRef.current) {
      mapRef.current.flyTo({ center: [userLocation.lng, userLocation.lat], zoom: 14 });
    }
  }

  function closeHangoutDetails() {
    setIsDetailOpen(false);
    setSelectedId(null);
    setSelected(null);
  }

  function openHangoutDetails(hangoutOrId) {
    const hangoutId =
      typeof hangoutOrId === "string" ? hangoutOrId : hangoutOrId?._id;
    if (!hangoutId) return;
    setSelectedId(hangoutId);
    if (hangoutOrId && typeof hangoutOrId === "object") {
      setSelected(hangoutOrId);
    }
    setIsDetailOpen(true);
  }

  function handleCloseDetail() {
    closeHangoutDetails();
  }

  useEffect(() => {
    if (!isDetailOpen) return;
    const previous = document.activeElement;
    detailRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        closeHangoutDetails();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previous?.isConnected && previous !== document.body) previous.focus();
      else mapRef.current?.getCanvas().focus();
    };
  }, [isDetailOpen]);

  useEffect(() => {
    if (!isDetailOpen || document.body.classList.contains("overflow-hidden")) return;
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, [isDetailOpen]);

  function closeHangoutClosedModal() {
    setShowHangoutClosedModal(false);
    const next = new URLSearchParams(searchParams);
    next.delete("hangoutClosed");
    next.delete("hangoutTitle");
    next.delete("hangoutId");
    const query = next.toString();
    nav(query ? `/app/map?${query}` : "/app/map", { replace: true });
  }

  function selectHangout(hangout) {
    closeTabletDrawers();
    setMobileControlsOpen(false);
    openHangoutDetails(hangout);
    const coords = hangout.location?.coordinates;
    if (mapRef.current && mapLoaded && coords?.length === 2) {
      mapRef.current.flyTo({ center: coords, zoom: 14, essential: true });
    }
  }

  function getDistance(hangout) {
    const coords = hangout.location?.coordinates;
    if (userLocation && coords?.length === 2) {
      return distanceKm(userLocation, { lng: coords[0], lat: coords[1] }).toFixed(2) + " km";
    }
    return formatDistance(hangout.distanceMeters) || "Nearby";
  }

  const canRenderPanels = mapReady && locationEnabled === true && !!mapboxToken;
  const listProps = { isLoading, selectedId, onSelect: selectHangout, getDistance };
  const withinListContent = (
    <HangoutList {...listProps} items={feed} emptyCopy="No hangouts within this radius yet." />
  );
  const joinedListContent = (
    <HangoutList
      {...listProps}
      items={showMyHangouts ? myHangouts : joinedHangouts}
      emptyCopy={showMyHangouts
        ? "You have not created any hangouts yet."
        : "You have not joined any hangouts yet."}
    />
  );
  const mobileNearbySummary = isLoading
    ? "Loading hangouts..."
    : `${feed.length} hangouts nearby`;

  const nearby = (
    <HangoutsPanel
      showHint={isDesktopLayout}
      searchRef={searchRef}
      searchQuery={searchQuery}
      onChangeSearchQuery={(e) => setSearchQuery(e.target.value)}
      onSubmitSearch={handleSearch}
      searchError={searchError}
      searchResults={searchResults}
      onSelectResult={handleSelectResult}
      radiusMeters={radiusMeters}
      showWithinList={showWithinList}
      onToggleWithinList={() => setShowWithinList((prev) => !prev)}
      showIcon={showIcon}
      hiddenIcon={hiddenIcon}
      listContent={withinListContent}
    />
  );
  const controls = (
    <ControlsPanel
      radiusMeters={radiusMeters}
      onChangeRadius={(e) => setRadiusMeters(Number(e.target.value))}
      shareAllEnabled={shareAllEnabled}
      onToggleShareAll={handleToggleShareAll}
      shareAllLoading={shareAllLoading}
      shareAllNote={shareAllNote}
      onShareAllNoteChange={(e) => setShareAllNote(e.target.value)}
      shareAllError={shareAllError}
      showMyHangouts={showMyHangouts}
      onToggleMyHangouts={() => setShowMyHangouts((prev) => !prev)}
      showJoinedList={showJoinedList}
      onToggleJoinedList={() => setShowJoinedList((prev) => !prev)}
      joinedHangoutsCount={joinedHangouts.length}
      myHangoutsCount={myHangouts.length}
      showIcon={showIcon}
      hiddenIcon={hiddenIcon}
      joinedListContent={joinedListContent}
    />
  );
  const actionClass = dark ? "btn btn-light shadow-sm" : "btn btn-dark shadow-sm";

  return (
    <>
      <MapCanvas
        mapReady={mapReady}
        locating={locating}
        locationEnabled={locationEnabled}
        mapContainerRef={mapContainerRef}
        onLoadMap={handleShowMap}
      >
        {!mapboxToken && (
          <div role="alert" className="position-absolute top-0 start-0 alert alert-warning">
            Missing Mapbox token. Set VITE_MAPBOX_TOKEN to load the map.
          </div>
        )}
        {canRenderPanels && isDesktopLayout && (
          <>
            <div className="position-absolute top-0 start-0 col-3 z-1 p-3 overflow-y-auto h-75 pe-none">
              <div className="pe-auto">{nearby}</div>
            </div>
            {!isDetailOpen && (
              <div className="position-absolute top-0 end-0 col-3 z-1 p-3 overflow-y-auto mh-100">
                {controls}
                <div className="d-flex justify-content-start mt-2">
                  <MapActions onRecenter={handleRecenter} disabled={!userLocation} />
                </div>
              </div>
            )}
          </>
        )}
        {canRenderPanels && !isDesktopLayout && !isDetailOpen && (
          <div role="group" aria-label="Map actions" className="position-absolute top-0 start-0 p-2 d-flex gap-2 z-1">
            {isTabletLayout && (
              <button
                type="button" className={actionClass}
                onClick={openListDrawer}
                aria-expanded={leftDrawerOpen}
                aria-controls="map-left-drawer"
              >
                List
              </button>
            )}
            <button
              type="button" className={actionClass}
              onClick={isTabletLayout ? openControlsDrawer : () => setMobileControlsOpen(true)}
              aria-expanded={isTabletLayout ? rightDrawerOpen : mobileControlsOpen}
              aria-controls="map-controls"
            >
              Controls
            </button>
            <MapActions onRecenter={handleRecenter} disabled={!userLocation} />
          </div>
        )}
        {canRenderPanels && isMobileLayout && !isDetailOpen && (
          <HangoutSheet summary={mobileNearbySummary}>{nearby}</HangoutSheet>
        )}
        {canRenderPanels && !isDetailOpen && (
          <HangoutsLoadingEmpty isLoading={isLoading} mapReady={mapReady} feedLength={feed.length} />
        )}
        {isDetailOpen && (
          <aside
            ref={detailRef}
            tabIndex={-1}
            className="position-absolute top-0 end-0 h-100 col-11 col-sm-7 col-md-5 col-xl-4 col-xxl-3 overflow-y-auto bg-body shadow z-3 pb-5"
            aria-label="Hangout details"
          >
            {selected ? (
              <HangoutDetailCard
                selected={selected}
                currentUserId={user?.id}
                userLocation={userLocation}
                isCreator={isCreator}
                isJoined={isJoined}
                isFull={isFull}
                isDetailLoading={isDetailLoading}
                shareEnabled={shareEnabled}
                shareError={shareError}
                shareLoading={shareLoading}
                shareNote={shareNote}
                shareNoteError={shareNoteError}
                driveDistanceLoading={driveDistanceLoading}
                driveDistanceKm={driveDistanceKm}
                driveDistanceError={driveDistanceError}
                routeLoading={routeLoading}
                routeVisible={routeVisible}
                routeError={routeError}
                formatDateTime={formatDateTime}
                resolveAvatar={resolveAvatar}
                distanceKm={distanceKm}
                onClose={handleCloseDetail}
                onJoinLeave={handleJoinLeave}
                joinActionError={joinActionError}
                isJoinApprovalRequired={isJoinApprovalRequired}
                isJoinRequestPending={isJoinRequestPending}
                pendingJoinRequests={selected?.pendingJoinRequests || []}
                joinRequestActionKey={joinRequestActionKey}
                onApproveJoinRequest={handleApproveJoinRequest}
                onDeclineJoinRequest={handleDeclineJoinRequest}
                onOpenProfile={(username, opts = {}) => {
                  const clean = String(username || "").replace(/^@+/, "").trim();
                  if (!clean) return;
                  const url = `/app/profile/${encodeURIComponent(clean)}`;
                  if (opts?.newTab) {
                    window.open(url, "_blank", "noopener,noreferrer");
                  } else {
                    nav(url);
                  }
                }}
                onRequestRemoveAttendee={openRemoveAttendeeConfirm}
                onDelete={openDeleteConfirm}
                onEdit={openEdit}
                onToggleShareLocation={handleToggleShareLocation}
                onToggleRoute={handleToggleRoute}
                onShareNoteChange={(e) => setShareNote(e.target.value)}
                onUpdateAttendeeStatus={handleUpdateAttendeeStatus}
                attendeeStatusUpdatingId={attendeeStatusUpdatingId}
                attendeeStatusError={attendeeStatusError}
              />
            ) : (
              <div className="d-flex align-items-center justify-content-between p-3">
                <span role="status">{isDetailLoading ? "Loading details..." : "Select a hangout"}</span>
                <button type="button" className="btn-close" aria-label="Close hangout details" onClick={handleCloseDetail} />
              </div>
            )}
          </aside>
        )}
      </MapCanvas>
      {canRenderPanels && isTabletLayout && (
        <MapOverlayDrawer id="map-left-drawer" open={leftDrawerOpen} title="Hangouts" onClose={closeTabletDrawers}>
          {nearby}
        </MapOverlayDrawer>
      )}
      {canRenderPanels && !isDesktopLayout && (
        <MapOverlayDrawer
          id="map-controls"
          side={isTabletLayout ? "right" : "bottom"}
          open={isTabletLayout ? rightDrawerOpen : mobileControlsOpen}
          title="Controls"
          onClose={isTabletLayout ? closeTabletDrawers : () => setMobileControlsOpen(false)}
        >
          {controls}
        </MapOverlayDrawer>
      )}
      {showCreate && (
        <HangoutModal
          isEditing={isEditing}
          formState={formState}
          onClose={closeModal}
          onSubmit={handleSubmit}
          onChangeField={(key, value) => setFormState((s) => ({ ...s, [key]: value }))}
        />
      )}
      {showDeleteConfirm && selected && isCreator && (
        <HangoutConfirmation title="Delete hangout" onClose={closeDeleteConfirm} onConfirm={confirmDelete}>
          <p className="fw-semibold">Are you sure you want to delete this hangout?</p>
          <p className="small text-body-secondary mb-0">
            This will remove &ldquo;{selected.title || "Untitled"}&rdquo; for everyone.
          </p>
        </HangoutConfirmation>
      )}
      {removeAttendeeTarget && selected && isCreator && (
        <HangoutConfirmation
          title="Remove attendee"
          onClose={closeRemoveAttendeeConfirm}
          onConfirm={confirmRemoveAttendee}
        >
          <p className="fw-semibold">
            Are you sure you want to remove {removeAttendeeTarget.displayName} from the hangout?
          </p>
          <p className="small text-body-secondary mb-0">They will also be removed from the hangout group chat.</p>
        </HangoutConfirmation>
      )}
      {showHangoutClosedModal && (
        <HangoutConfirmation title="Hangout closed" onClose={closeHangoutClosedModal}>
          <p className="fw-semibold">This hangout is no longer available.</p>
          <p className="small text-body-secondary mb-0">
            {hangoutTitleParam
              ? `"${hangoutTitleParam}" has already closed or was removed.`
              : "The hangout has already closed or was removed."}
          </p>
        </HangoutConfirmation>
      )}
    </>
  );
}
