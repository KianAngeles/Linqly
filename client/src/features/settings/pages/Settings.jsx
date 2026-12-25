import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../store/AuthContext";
import { usersApi } from "../../../api/users.api";
import { API_BASE } from "../../../shared/api/http.js";
import { useDarkMode } from "../../../shared/ui/theme";
import AvatarCropper from "../../../shared/components/AvatarCropper";

const privacyFields = [
  ["gender", "Gender", "your gender"],
  ["birthday", "Birthday / Age", "your birthday"],
  ["location", "Location", "your location"],
  ["interests", "Interests", "your interests"],
  ["about", "About Me", "your about section"],
  ["friends", "Friends List", "your friends list"],
  ["hangoutsCreated", "Created Hangouts", "hangouts you created"],
  ["hangoutsJoined", "Joined Hangouts", "hangouts you joined"],
];

export default function Settings() {
  const { user, accessToken, setUser } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const dark = useDarkMode();
  const primary = dark ? "btn btn-light" : "btn btn-dark";
  const secondary = dark ? "btn btn-outline-light border-light" : "btn btn-outline-dark border-dark";
  const fileRef = useRef(null);
  const privacyRef = useRef(null);

  const [username, setUsername] = useState(user?.username || "");
  const [saving, setSaving] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [pendingUrl, setPendingUrl] = useState("");
  const [pendingImage, setPendingImage] = useState(null);
  const [privacyLoading, setPrivacyLoading] = useState(true);
  const [privacyError, setPrivacyError] = useState("");
  const [privacySettings, setPrivacySettings] = useState({
    gender: "Public",
    birthday: "Friends",
    location: "Friends",
    interests: "Public",
    about: "Public",
    friends: "Friends",
    hangoutsCreated: "Friends",
    hangoutsJoined: "Only me",
  });

  const isPrivacyTab = useMemo(
    () => new URLSearchParams(location.search).get("tab") === "privacy",
    [location.search]
  );

  useEffect(() => {
    if (!isPrivacyTab || privacyLoading || !privacyRef.current) return;
    const headerHeight = document.querySelector("header")?.offsetHeight || 0;
    window.scrollTo({
      top: window.scrollY + privacyRef.current.getBoundingClientRect().top - headerHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [isPrivacyTab, privacyLoading]);

  useEffect(() => {
    setUsername(user?.username || "");
  }, [user?.username]);

  useEffect(() => {
    if (!accessToken) return;
    usersApi
      .getPrivacy(accessToken)
      .then((data) => {
        if (!data?.privacy) return;
        setPrivacySettings((prev) => ({ ...prev, ...data.privacy }));
      })
      .catch(() => setPrivacyError("Unable to load your privacy settings."))
      .finally(() => setPrivacyLoading(false));
  }, [accessToken]);

  const previewUrl = useMemo(() => {
    if (user?.avatarUrl) {
      if (user.avatarUrl.startsWith("http://") || user.avatarUrl.startsWith("https://")) {
        return user.avatarUrl;
      }
      return `${API_BASE}${user.avatarUrl}`;
    }
    return "";
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (!pendingUrl) return;
    const image = new Image();
    image.onload = () => setPendingImage(image);
    image.onerror = () => {
      setErr("Unable to open this image. Choose another photo.");
      setPendingUrl("");
    };
    image.src = pendingUrl;
    return () => {
      image.onload = null;
      image.onerror = null;
      URL.revokeObjectURL(pendingUrl);
    };
  }, [pendingUrl]);

  function onSelectAvatar(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setErr("");
    setOk("");
    setPendingImage(null);
    setPendingUrl(URL.createObjectURL(file));
    event.target.value = "";
  }

  function closeCropper() {
    setPendingUrl("");
    setPendingImage(null);
    // Wait until React has re-enabled the file input after an upload.
    requestAnimationFrame(() => fileRef.current?.focus());
  }

  async function onConfirmAvatar(canvas) {
    if (!canvas || savingAvatar) return;
    setErr("");
    setOk("");
    setSavingAvatar(true);
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Failed to crop image");
      const file = new File([blob], "avatar.png", { type: "image/png" });
      const data = await usersApi.uploadAvatar(accessToken, file);
      if (data?.user) setUser(data.user);
      setOk("Avatar updated");
      closeCropper();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSavingAvatar(false);
    }
  }

  async function updatePrivacy(key, value) {
    setPrivacyError("");
    setPrivacySettings((prev) => ({ ...prev, [key]: value }));
    if (!accessToken) return;
    try {
      const data = await usersApi.updatePrivacy(accessToken, { [key]: value });
      if (data?.privacy) {
        setUser((prev) => ({ ...(prev || {}), privacy: data.privacy }));
      }
    } catch {
      setPrivacySettings((prev) =>
        prev[key] === value ? { ...prev, [key]: privacySettings[key] } : prev
      );
      setPrivacyError("Unable to save this privacy setting. Please try again.");
    }
  }

  async function onSave(e) {
    e.preventDefault();
    setErr("");
    setOk("");
    setSaving(true);
    try {
      const data = await usersApi.updateMe(accessToken, {
        username: username.trim(),
      });
      if (data?.user) setUser(data.user);
      setOk("Profile saved");
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="col-12 col-lg-10 col-xl-8 col-xxl-7 mx-auto px-2 px-sm-3 py-4 text-body">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h3 className="fw-bold m-0">Settings</h3>
        <button type="button" className={secondary} onClick={() => nav("/app")}>
          Back to app
        </button>
      </div>

      {err && <div role="alert" className="alert alert-secondary text-break">{err}</div>}
      {ok && <div role="status" className="alert alert-secondary">{ok}</div>}

      <section className="bg-body border rounded-3 p-3 p-md-4 mb-4" aria-labelledby="profile-heading">
        <h4 id="profile-heading" className="fs-5 fw-bold mb-3">Profile</h4>
        <div className="row g-3 align-items-center mb-3">
          <div className="col-12 col-sm-auto">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Avatar"
                width="72"
                height="72"
                className="rounded-circle object-fit-cover"
              />
            ) : (
              <svg
                width="72"
                height="72"
                className="rounded-circle bg-body-secondary fs-4 fw-semibold"
                aria-hidden="true"
              >
                <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor">
                  {String(user?.username || "?").charAt(0).toUpperCase()}
                </text>
              </svg>
            )}
          </div>
          <div className="col-12 col-sm">
            <label className="form-label" htmlFor="avatar-file">Upload avatar</label>
            <input
              ref={fileRef}
              id="avatar-file"
              type="file"
              accept="image/*"
              onChange={onSelectAvatar}
              className="form-control"
              disabled={savingAvatar}
            />
          </div>
        </div>

        {pendingUrl && !pendingImage && <div role="status" className="mb-3">Loading image...</div>}
        {pendingImage && (
          <AvatarCropper
            image={pendingImage}
            saving={savingAvatar}
            onCancel={closeCropper}
            onConfirm={onConfirmAvatar}
          />
        )}

        <form onSubmit={onSave}>
          <div className="mb-3">
            <label htmlFor="settings-username" className="form-label">Username</label>
            <input
              id="settings-username"
              className="form-control"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="mb-3">
            <label htmlFor="settings-email" className="form-label">Email</label>
            <input
              id="settings-email"
              className="form-control bg-body-tertiary"
              value={user?.email || ""}
              readOnly
            />
          </div>
          <button className={primary} type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        </form>
      </section>

      <section ref={privacyRef} className="bg-body border rounded-3 p-3 p-md-4" aria-labelledby="privacy-heading">
        <h4 id="privacy-heading" className="fs-5 fw-bold mb-3">Privacy</h4>
        {privacyError && <div role="alert" className="alert alert-secondary">{privacyError}</div>}
        {privacyLoading ? (
          <div role="status" className="d-flex align-items-center gap-2">
            <span className="spinner-border spinner-border-sm" aria-hidden="true" />
            Loading privacy settings
          </div>
        ) : (
          <div className="list-group list-group-flush">
            {privacyFields.map(([key, label, subject]) => (
              <div key={key} className="list-group-item px-0 py-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div>
                  <div className="fw-semibold" id={`privacy-${key}`}>{label}</div>
                  <div className="small text-body-secondary">Control who can see {subject}.</div>
                </div>
                <div className="d-flex flex-wrap gap-1" role="group" aria-labelledby={`privacy-${key}`}>
                  {["Public", "Friends", "Only me"].map((option) => {
                    const selected = privacySettings[key] === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={selected}
                        className={`${selected ? primary : secondary} rounded-pill px-2 py-2`}
                        onClick={() => updatePrivacy(key, option)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
