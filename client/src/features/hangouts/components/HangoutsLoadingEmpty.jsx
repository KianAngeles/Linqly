// src/components/hangouts/HangoutsLoadingEmpty.jsx
export default function HangoutsLoadingEmpty({ isLoading, mapReady, feedLength }) {
  return (
    <>
      {isLoading && (
        <div role="status" className="position-absolute top-50 start-50 translate-middle-x pe-none badge bg-body text-body shadow-sm">Loading hangouts...</div>
      )}
      {!isLoading && mapReady && feedLength === 0 && (
        <div role="status" className="position-absolute top-50 start-50 translate-middle text-center pe-none bg-body text-body rounded-3 px-3 py-2 small shadow-sm">
          No hangouts in this area yet. Try increasing the radius or searching.
        </div>
      )}
    </>
  );
}
