import { AuthPanel } from "./AuthCardLayout";

export default function AuthSplitLayout({ side = "left", panelHeading, panelText, ...panel }) {
  return (
    <main className="container-fluid bg-body-tertiary px-0">
      <div className="row g-0 min-vh-100">
        <div className="col-12 col-lg-6 d-flex align-items-center justify-content-center px-3 py-4">
          <div className="col-12 col-sm-10 col-md-8 col-lg-12 col-xl-10 col-xxl-9">
            <AuthPanel {...panel} showBack />
          </div>
        </div>
        <aside
          className={`col-lg-6 d-none d-lg-flex align-items-center justify-content-center bg-black bg-gradient text-white position-relative overflow-hidden ${side === "right" ? "order-first" : ""}`}
          aria-hidden="true"
        >
          <div className="col-8 col-xl-7 position-relative z-1">
            <div className="fs-2 fw-bold lh-sm mb-3">{panelHeading}</div>
            <p className="text-white text-opacity-75 fs-5 mb-0">{panelText}</p>
          </div>
          <div className="position-absolute top-0 start-100 translate-middle col-8">
            <div className="ratio ratio-1x1 border border-white border-opacity-25 rounded-circle" />
          </div>
          <div className="position-absolute top-100 start-0 translate-middle col-5">
            <div className="ratio ratio-1x1 border border-white border-opacity-25 rounded-circle" />
          </div>
          <div className="position-absolute bottom-0 end-0 m-5 col-2">
            <div className="ratio ratio-1x1 border border-white border-opacity-25 rounded-circle" />
          </div>
        </aside>
      </div>
    </main>
  );
}
