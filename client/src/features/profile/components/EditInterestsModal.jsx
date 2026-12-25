import { interestLabel } from "./interests";
import { useState } from "react";
import ProfileDialog from "./ProfileDialog";
import { useDarkMode } from "../../../shared/ui/theme";

export default function EditInterestsModal({ options, selected, onClose, onSave }) {
  const [query, setQuery] = useState("");
  const [tags, setTags] = useState(selected);
  const dark = useDarkMode();
  const filtered = options.filter((opt) =>
    interestLabel(opt).toLowerCase().includes(query.trim().toLowerCase()),
  );
  function toggle(tag) {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }
  return (
    <ProfileDialog
      title="Edit Interests"
      dirty={JSON.stringify(selected) !== JSON.stringify(tags)}
      onClose={onClose}
      onSave={() => onSave(tags)}
    >
      <div>
        <label htmlFor="interest-search" className="form-label">
          Search interests
        </label>
        <input
          id="interest-search"
          type="search"
          className="form-control"
          placeholder="Search interests"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="d-flex flex-wrap gap-2">
        {filtered.map((option) => (
          <button
            type="button"
            key={option}
            className={`btn btn-sm rounded-pill text-break mw-100 d-block ${tags.includes(option) ? (dark ? "btn-light" : "btn-dark") : "border border-secondary text-body focus-ring focus-ring-secondary"}`}
            aria-pressed={tags.includes(option)}
            onClick={() => toggle(option)}
          >
            {interestLabel(option)}
          </button>
        ))}
      </div>
      <div className="d-flex justify-content-between align-items-center">
        <h3 className="fs-6 mb-0">Selected</h3>
        <button
          type="button"
          className="btn btn-sm border border-secondary text-body focus-ring focus-ring-secondary"
          disabled={!tags.length}
          onClick={() => setTags([])}
        >
          Clear all
        </button>
      </div>
      <div className="d-flex flex-wrap gap-2">
        {tags.length
          ? tags.map((tag) => (
              <button
                type="button"
                className="focus-ring focus-ring-secondary btn btn-sm bg-body-secondary text-body rounded-pill text-break mw-100 d-block"
                key={tag}
                aria-label={"Remove " + interestLabel(tag)}
                onClick={() => toggle(tag)}
              >
                {interestLabel(tag)} &times;
              </button>
            ))
          : "No interests selected."}
      </div>
    </ProfileDialog>
  );
}
