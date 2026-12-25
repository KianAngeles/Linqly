import MapSearch from "./MapSearch";

export default function HangoutsPanel({
  searchRef,
  searchQuery,
  onChangeSearchQuery,
  onSubmitSearch,
  searchError,
  searchResults,
  onSelectResult,
  radiusMeters,
  showWithinList,
  onToggleWithinList,
  showIcon,
  hiddenIcon,
  listContent,
  showHint = true,
}) {
  return (
    <div className="text-body d-flex flex-column gap-2">
      {showHint && <div className="small text-body bg-body rounded-3 px-3 py-2 shadow-sm">Click on the map to drop a new hangout pin.</div>}

      <MapSearch
        searchRef={searchRef}
        searchQuery={searchQuery}
        onChangeSearchQuery={onChangeSearchQuery}
        onSubmitSearch={onSubmitSearch}
        searchError={searchError}
        searchResults={searchResults}
        onSelectResult={onSelectResult}
      />

      <div className="bg-body rounded-3 shadow-sm">
        <div className="d-flex justify-content-between align-items-center p-2 ps-3">
          <div>
            <div className="fw-semibold small">Within radius</div>
            <div className="text-body-secondary small">{Math.round(radiusMeters / 1000)} km around you</div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-light"
            aria-expanded={showWithinList}
            onClick={onToggleWithinList}
            aria-label={showWithinList ? "Hide list" : "Show list"}
            title={showWithinList ? "Hide" : "Show"}
          >
            <img width="18" height="18" src={showWithinList ? hiddenIcon : showIcon} alt="" />
          </button>
        </div>
        {showWithinList && listContent}
      </div>
    </div>
  );
}
