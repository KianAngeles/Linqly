export default function MapSearch({
  searchRef,
  searchQuery,
  onChangeSearchQuery,
  onSubmitSearch,
  searchError,
  searchResults,
  onSelectResult,
}) {
  return (
    <div className="bg-body rounded-3 p-2 shadow-sm text-break" ref={searchRef}>
      <form role="search" onSubmit={onSubmitSearch} className="d-flex gap-2">
        <input
          aria-label="Search a place"
          type="search"
          className="form-control form-control-sm"
          placeholder="Search a place..."
          value={searchQuery}
          onChange={onChangeSearchQuery}
        />
      </form>
      {searchError && <div role="alert" className="text-danger small mt-1">{searchError}</div>}
      {searchResults.length > 0 && (
        <div className="list-group mt-2">
          {searchResults.map((f) => (
            <button
              key={f.id}
              type="button"
              className="list-group-item list-group-item-action text-break small"
              onClick={() => onSelectResult(f)}
            >
              {f.place_name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
