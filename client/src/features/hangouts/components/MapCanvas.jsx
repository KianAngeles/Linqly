import MapGate from "./MapGate";

export default function MapCanvas({
  mapReady,
  locating,
  locationEnabled,
  mapContainerRef,
  onLoadMap,
  children,
}) {
  return (
    <div className="position-relative d-flex flex-column h-100 w-100 overflow-hidden bg-body-tertiary z-0">
      <div ref={mapContainerRef} data-map-canvas="" className="w-100 flex-grow-1 overflow-hidden" />
      {!mapReady && <MapGate onLoadMap={onLoadMap} />}
      {mapReady && locating && (
        <div role="status" className="position-absolute top-50 start-50 translate-middle bg-body rounded-3 shadow p-3">
          <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
          Locating...
        </div>
      )}
      {mapReady && locationEnabled === false && (
        <div role="alert" className="position-absolute top-50 start-50 translate-middle col-10 col-md-6 bg-body rounded-3 shadow p-4 text-center">
          <h2 className="h5">We can&apos;t access your location.</h2>
          Enable location in your browser settings to continue.
        </div>
      )}
      {children}
    </div>
  );
}
