import { useState } from "react";
import ProfileDialog from "./ProfileDialog";

export default function PrivacySelectorModal({ isOpen, ...props }) {
  return isOpen ? <Selector {...props} /> : null;
}
function Selector({ title, value = "public", onClose, onSave }) {
  const [selected, setSelected] = useState(value);
  return (
    <ProfileDialog
      title={title}
      dirty={selected !== value}
      onClose={onClose}
      onSave={() => onSave(selected)}
    >
      {Object.entries({ public: "Public", friends: "Friends", only_me: "Only me" }).map(
        ([id, label]) => (
          <label key={id} className="d-flex gap-2 align-items-center">
            <input
              type="radio"
              name="audience"
              className="form-check-input mt-0"
              value={id}
              checked={selected === id}
              onChange={() => setSelected(id)}
            />
            {label}
          </label>
        ),
      )}
    </ProfileDialog>
  );
}
