import { Link } from "react-router-dom";
import logo from "../../../assets/icons/linqly-favicon.png";
import leftArrowIcon from "../../../assets/icons/left-arrow.png";

export function AuthPanel({ title, subtitle, children, footer, showBack = false }) {
  return (
    <section className="card bg-body text-body border rounded-4 shadow-sm" aria-labelledby="auth-title">
      <div className="card-body p-4 px-md-5">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-4">
          <span className="d-inline-flex align-items-center gap-2 fs-5 fw-bold">
            <img src={logo} width="32" height="32" alt="" />
            Linqly
          </span>
          {showBack && (
            <Link to="/" className="d-inline-flex align-items-center gap-2 link-body-emphasis py-2">
              <img src={leftArrowIcon} width="20" height="20" alt="" className="bg-white rounded-circle p-1" />
              Back
            </Link>
          )}
        </div>
        <h1 id="auth-title" className="fs-2 fw-bold mb-2">{title}</h1>
        {subtitle && <p className="text-body-secondary mb-4">{subtitle}</p>}
        {children}
        {footer && <div className="border-top pt-3 mt-4 text-center text-body-secondary">{footer}</div>}
      </div>
    </section>
  );
}

export default function AuthCardLayout(props) {
  const footer = (
    <Link className="link-body-emphasis text-decoration-underline" to="/login">
      Back to login
    </Link>
  );

  return (
    <main className="bg-body-tertiary min-vh-100 d-flex align-items-center py-4">
      <div className="container px-3">
        <div className="col-12 col-sm-11 col-md-9 col-lg-6 col-xl-5 mx-auto">
          <AuthPanel {...props} footer={footer} />
        </div>
      </div>
    </main>
  );
}
