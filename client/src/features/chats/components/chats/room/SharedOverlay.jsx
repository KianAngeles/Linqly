const labels = { media: "Shared media", files: "Shared files", links: "Shared links" };

export function SharedTabs({ active, onSelect }) {
  return (
    <div className="d-flex flex-wrap gap-1" role="group" aria-label="Shared content">
      {Object.entries(labels).map(([kind, label]) => (
        <button
          key={kind}
          type="button"
          aria-pressed={active === kind}
          className={`btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary flex-fill text-wrap ${active === kind ? "active bg-body-secondary" : ""}`}
          onClick={() => onSelect(kind)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function SharedOverlay({
  panel, selectedChatId, onClose, openSharedPanel, attachmentsData,
  sharedMediaGroups, sharedFileGroups, sharedLinkGroups,
  resolveAttachmentUrl, formatFileSize, onMediaClick, onDownload,
}) {
  if (!panel || !selectedChatId) return null;
  const groups = { media: sharedMediaGroups, files: sharedFileGroups, links: sharedLinkGroups }[panel];
  const { loading, error } = attachmentsData[panel];
  return (
    <section className="d-flex flex-column gap-2" aria-label="Shared items">
      <header className="d-flex align-items-center justify-content-between gap-2">
        <h2 className="h6 mb-0">{labels[panel]}</h2>
        <button type="button" className="btn-close" aria-label="Close shared content" onClick={onClose} />
      </header>
      <SharedTabs active={panel} onSelect={openSharedPanel} />
      {loading ? <p role="status" className="small text-body-secondary">Loading...</p> : error ? (
        <div role="alert" className="alert alert-danger text-break p-2">
          {error} <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => openSharedPanel(panel)}>Retry</button>
        </div>
      ) : !groups.length ? (
        <p className="small text-body-secondary">No {panel} yet.</p>
      ) : groups.map(({ label, items }) => (
        <section key={label}>
          <h3 className="h6 small fw-semibold">{label}</h3>
          {panel === "media" ? (
            <div className="row row-cols-2 g-2">
              {items.map((item) => {
                const url = resolveAttachmentUrl(item.url);
                return (
                  <div key={item.id} className="col">
                    <button
                      type="button"
                      className="focus-ring focus-ring-secondary btn p-0 border rounded-3 overflow-hidden ratio ratio-1x1"
                      aria-label={`Preview shared ${item.type}`}
                      onClick={() => onMediaClick(url, item.type)}
                    >
                      {item.type === "image" ? (
                        <img src={url} alt="" className="object-fit-cover" />
                      ) : (
                        <video src={url} muted playsInline preload="metadata" className="object-fit-cover" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="list-group">
              {items.map((item) => (
                <div key={`${item.id}-${item.url || ""}`} className="list-group-item px-2 small text-break">
                  <a className="link-body-emphasis" href={panel === "files" ? resolveAttachmentUrl(item.fileUrl) : item.url} target="_blank" rel="noreferrer">
                    {panel === "files" ? item.fileName || "file" : item.url}
                  </a>
                  {panel === "files" && (
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-1">
                      <span className="text-body-secondary">{formatFileSize(item.fileSize)}</span>
                      <button type="button" className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary" onClick={() => onDownload(item.id, item.fileName || "file")}>Download</button>
                    </div>
                  )}
                  <div className="text-body-secondary">{new Date(item.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </section>
  );
}
