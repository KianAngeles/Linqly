import ProfileDialog from "./ProfileDialog";
import { useEffect, useState } from "react";
import { usersApi } from "../api/users.api";

const BIO_LIMIT = 150;

export default function EditProfileModal({ onClose, profile, accessToken, onSaved }) {
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [usernameInput, setUsernameInput] = useState(
    profile?.username ? `@${profile.username}` : "",
  );
  const [usernameNormalized, setUsernameNormalized] = useState(profile?.username || "");
  const [usernameStatus, setUsernameStatus] = useState({
    state: "idle",
    message: "",
  });
  const [bio, setBio] = useState(profile?.bio || "");
  const displayNameError = !displayName.trim() ? "Display name is required." : "";
  const bioError = bio.length > BIO_LIMIT ? "Bio is too long." : "";

  useEffect(() => {
    if (usernameStatus.state !== "checking" || !usernameNormalized) return;
    let active = true;
    const handle = setTimeout(() => {
      usersApi
        .checkUsername(usernameNormalized)
        .then((data) => {
          if (!active) return;
          setUsernameStatus({
            state: data.available ? "available" : "taken",
            message: data.available ? "Username is available" : "Username is already taken",
          });
        })
        .catch(() => {
          if (!active) return;
          setUsernameStatus({
            state: "invalid",
            message: "Unable to check username",
          });
        });
    }, 400);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [usernameNormalized, usernameStatus.state]);

  function changeUsername(e) {
    const raw = e.target.value;
    const trimmed = raw.trim();
    if (!trimmed) {
      setUsernameInput("");
      setUsernameNormalized("");
      setUsernameStatus({ state: "idle", message: "" });
      return;
    }
    const hasInvalid = /[^a-zA-Z0-9_@]/.test(trimmed);
    let next = trimmed.replace(/^@+/, "");
    next = next.toLowerCase().replace(/[^a-z0-9_]/g, "");
    const normalized = next;
    const display = normalized ? `@${normalized}` : "";
    setUsernameInput(display);
    setUsernameNormalized(normalized);
    if (normalized === profile?.username) {
      setUsernameStatus({ state: "idle", message: "" });
      return;
    }
    if (hasInvalid || !/^[a-z0-9_]{3,30}$/.test(normalized)) {
      setUsernameStatus({
        state: "invalid",
        message:
          "Username must be 3-30 characters and contain only letters, numbers, or underscore.",
      });
    } else {
      setUsernameStatus({
        state: "checking",
        message: "Checking username...",
      });
    }
  }
  async function save() {
    if (displayNameError || bioError) throw new Error(displayNameError || bioError);
    if (!usernameNormalized) throw new Error("Username is required.");
    if (!["idle", "available"].includes(usernameStatus.state))
      throw new Error("Please choose a valid username.");
    if (!accessToken) throw new Error("Missing access token.");
    const payload = {
      displayName: displayName.trim(),
      bio: bio.trim(),
      about: profile.about.trim(),
      interests: profile.interests,
    };
    if (usernameNormalized && usernameNormalized !== profile?.username) {
      payload.username = usernameNormalized;
    }
    const data = await usersApi.updateMe(accessToken, payload);
    if (data?.user) {
      onSaved?.(data.user);
    }
  }
  return (
    <ProfileDialog
      title="Edit Profile"
      dirty={
        displayName !== profile.displayName ||
        usernameNormalized !== profile.username ||
        bio !== profile.bio
      }
      onClose={onClose}
      onSave={save}
      saveLabel="Save Changes"
    >
      <div>
        <label className="form-label" htmlFor="display-name">
          Display name
        </label>
        <input
          id="display-name"
          required
          className="form-control"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          aria-invalid={!!displayNameError}
        />
        {displayNameError && (
          <div role="alert" className="form-text">
            {displayNameError}
          </div>
        )}
      </div>
      <div>
        <label htmlFor="username" className="form-label">
          Username
        </label>
        <input
          id="username"
          className="form-control"
          required
          value={usernameInput}
          aria-describedby="username-status"
          onChange={changeUsername}
        />
        <div id="username-status" role="status" className="form-text">
          {usernameStatus.message}
        </div>
      </div>
      <div>
        <label className="form-label" htmlFor="bio">
          Bio
        </label>
        <textarea
          id="bio"
          className="form-control"
          rows={3}
          maxLength={BIO_LIMIT}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
        />
        <div className="form-text text-end">
          {bio.length}/{BIO_LIMIT}
        </div>
      </div>
    </ProfileDialog>
  );
}
