import { useEffect, useState } from "react";
import AvatarCropper from "../../../shared/components/AvatarCropper";
import { usersApi } from "../api/users.api";
import ProfileDialog from "./ProfileDialog";

export default function UploadAvatarModal({ accessToken, onSaved, onClose }) {
  const [file, setFile] = useState(null);
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setError("Failed to load image");
    img.src = url;
    return () => {
      img.onload = img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [file]);
  function select(e) {
    const next = e.target.files?.[0];
    if (!next) return;
    if (!["image/png", "image/jpeg"].includes(next.type)) {
      setError("Only JPG or PNG files are allowed.");
      return;
    }
    setError("");
    setImage(null);
    setFile(next);
  }
  async function upload(canvas) {
    if (!accessToken) throw new Error("Missing access token.");
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Failed to prepare image");
    const { user } = await usersApi.uploadAvatar(
      accessToken,
      new File([blob], "avatar.png", { type: "image/png" }),
    );
    if (user) onSaved(user);
  }
  return (
    <ProfileDialog
      title="Upload Avatar"
      dirty={!!image}
      onClose={onClose}
      onSave={upload}
      customActions
    >
      {({ saving, submit }) => (
        <>
          <div>
            <label htmlFor="avatar-file" className="form-label">
              Choose image
            </label>
            <input
              className="form-control"
              id="avatar-file"
              type="file"
              accept="image/png,image/jpeg"
              onChange={select}
            />
          </div>
          {error && (
            <div role="alert" className="alert alert-secondary">
              {error}
            </div>
          )}
          {image ? (
            <div
              onKeyDownCapture={(e) => {
                // Let the native dialog handle Escape and confirm discarding the crop.
                if (e.key === "Escape") e.stopPropagation();
              }}
            >
              <AvatarCropper
                key={image.src}
                image={image}
                size={220}
                circularExport={false}
                saving={saving}
                onConfirm={submit}
                onCancel={onClose}
              />
            </div>
          ) : (
            <button type="button" className="btn border border-secondary text-body focus-ring focus-ring-secondary" onClick={onClose}>
              Cancel
            </button>
          )}
        </>
      )}
    </ProfileDialog>
  );
}
